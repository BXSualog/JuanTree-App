import { Router } from "express";
import bcrypt from "bcryptjs";
import {
  formatZodError,
  loginSchema,
  registerSchema,
  refreshSchema,
  redeemInvestorCodeSchema,
  updateProfileSchema,
  type AuthResponse,
  type UserRole,
} from "@aquillarai/shared";
import { prisma } from "../lib/prisma";
import { normalizeEmail } from "../lib/investorCodes";
import {
  createAccessToken,
  createRefreshToken,
  getSessionExpiry,
  hashToken,
  verifyRefreshToken,
} from "../lib/tokens";
import { requireAuth, type AuthedRequest } from "../middleware/auth";

export const authRouter = Router();

function toAuthUser(user: {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone?: string | null;
}) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    phone: user.phone ?? null,
  };
}

async function issueTokens(
  user: { id: string; email: string; fullName: string; role: UserRole; phone?: string | null },
  deviceInfo?: string,
): Promise<AuthResponse> {
  const authUser = toAuthUser(user);
  const accessToken = createAccessToken(authUser);
  const refreshToken = createRefreshToken(user.id);
  const expiresAt = getSessionExpiry();

  await prisma.userSession.create({
    data: {
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt,
      deviceInfo,
    },
  });

  return {
    user: authUser,
    tokens: {
      accessToken,
      refreshToken,
      expiresAt: expiresAt.toISOString(),
    },
  };
}

authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const { fullName, email, password, phone } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(409).json({ error: "Email already registered" });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { fullName, email, passwordHash, phone, role: "USER" },
  });

  const response = await issueTokens(user, req.headers["user-agent"]);
  return res.status(201).json(response);
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.status !== "ACTIVE") {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const response = await issueTokens(user, req.headers["user-agent"]);
  return res.json(response);
});

authRouter.post("/redeem-investor-code", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = redeemInvestorCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  if (req.user!.role !== "USER") {
    return res.status(400).json({ error: "Co-Planter access is already enabled for this account" });
  }

  const normalizedCode = parsed.data.code.trim().toUpperCase();
  const accessCode = await prisma.investorAccessCode.findUnique({
    where: { code: normalizedCode },
  });

  if (!accessCode) {
    return res.status(404).json({ error: "Invalid co-planter access code" });
  }

  if (accessCode.redeemedById) {
    return res.status(409).json({ error: "This co-planter access code has already been used" });
  }

  if (accessCode.expiresAt && accessCode.expiresAt < new Date()) {
    return res.status(410).json({ error: "This co-planter access code has expired" });
  }

  if (
    accessCode.assignedEmail &&
    normalizeEmail(accessCode.assignedEmail) !== normalizeEmail(req.user!.email)
  ) {
    return res.status(403).json({
      error: "This co-planter access code was issued for a different email address",
    });
  }

  const updatedUser = await prisma.$transaction(async (tx) => {
    await tx.investorAccessCode.update({
      where: { id: accessCode.id },
      data: {
        redeemedById: req.user!.id,
        redeemedAt: new Date(),
      },
    });

    return tx.user.update({
      where: { id: req.user!.id },
      data: { role: "INVESTOR" },
      select: { id: true, email: true, fullName: true, role: true, phone: true },
    });
  });

  const response = await issueTokens(updatedUser, req.headers["user-agent"]);
  return res.json(response);
});

authRouter.post("/refresh", async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  try {
    const { sub: userId } = verifyRefreshToken(parsed.data.refreshToken);
    const tokenHash = hashToken(parsed.data.refreshToken);

    const session = await prisma.userSession.findFirst({
      where: {
        userId,
        refreshTokenHash: tokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!session || session.user.status !== "ACTIVE") {
      return res.status(401).json({ error: "Session expired" });
    }

    await prisma.userSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const response = await issueTokens(session.user, req.headers["user-agent"]);
    return res.json(response);
  } catch {
    return res.status(401).json({ error: "Invalid refresh token" });
  }
});

authRouter.post("/logout", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (parsed.success) {
    const tokenHash = hashToken(parsed.data.refreshToken);
    await prisma.userSession.updateMany({
      where: { userId: req.user!.id, refreshTokenHash: tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } else {
    await prisma.userSession.updateMany({
      where: { userId: req.user!.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  return res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { id: true, email: true, fullName: true, role: true, phone: true },
  });
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  return res.json({ user: toAuthUser(user) });
});

authRouter.patch("/me", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const data: { fullName?: string; phone?: string | null } = {};
  if (parsed.data.fullName !== undefined) data.fullName = parsed.data.fullName;
  if (parsed.data.phone !== undefined) data.phone = parsed.data.phone;

  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data,
    select: { id: true, email: true, fullName: true, role: true, phone: true },
  });

  return res.json({ user: toAuthUser(user) });
});
