import { Router } from "express";
import bcrypt from "bcryptjs";
import {
  createAssignmentSchema,
  createInvestorInviteSchema,
  createInvestmentSchema,
  createPlotSchema,
  createStewardAccountSchema,
  formatZodError,
  reviewStewardApplicationSchema,
  updatePlotSchema,
  updateUserStatusSchema,
} from "@aquillarai/shared";
import { prisma } from "../lib/prisma";
import { saveProfileImage } from "../lib/avatars";
import { getPlotInvestorsMap, getPlotStewardsMap, plotHealthColor } from "../lib/plotMeta";
import { getLatestTreePhotoMap } from "../lib/treePhotos";
import { generateUniqueInvestorCode, normalizeEmail } from "../lib/investorCodes";
import { createNotification } from "../lib/notifications";
import { generatePartnerToken } from "../lib/partnerTokens";
import { hashToken } from "../lib/tokens";
import { requireAuth, requireRole, type AuthedRequest } from "../middleware/auth";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole("ADMIN"));

function serializeInvite(invite: {
  id: string;
  code: string;
  assignedEmail: string | null;
  label: string | null;
  createdAt: Date;
  expiresAt: Date | null;
  redeemedAt: Date | null;
  redeemedBy: { id: string; fullName: string; email: string } | null;
  createdBy: { id: string; fullName: string } | null;
}) {
  const now = new Date();
  const status = invite.redeemedAt
    ? "REDEEMED"
    : invite.expiresAt && invite.expiresAt < now
      ? "EXPIRED"
      : "PENDING";

  return {
    id: invite.id,
    code: invite.code,
    assignedEmail: invite.assignedEmail,
    label: invite.label,
    status,
    createdAt: invite.createdAt.toISOString(),
    expiresAt: invite.expiresAt?.toISOString() ?? null,
    redeemedAt: invite.redeemedAt?.toISOString() ?? null,
    redeemedBy: invite.redeemedBy
      ? {
          id: invite.redeemedBy.id,
          fullName: invite.redeemedBy.fullName,
          email: invite.redeemedBy.email,
        }
      : null,
    createdBy: invite.createdBy
      ? {
          id: invite.createdBy.id,
          fullName: invite.createdBy.fullName,
        }
      : null,
  };
}

adminRouter.get("/stats", async (_req, res) => {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [
    activePlots,
    totalTrees,
    atRiskTrees,
    visitsThisWeek,
    pendingCodes,
    stewards,
    plots,
    assignments,
    recentVisits,
    recentCodes,
  ] = await Promise.all([
    prisma.treePlot.count({ where: { status: "ACTIVE" } }),
    prisma.tree.count(),
    prisma.tree.count({ where: { status: { in: ["AT_RISK", "DEAD"] } } }),
    prisma.fieldVisit.count({ where: { visitedAt: { gte: weekAgo } } }),
    prisma.investorAccessCode.count({
      where: {
        assignedEmail: { not: null },
        redeemedById: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    }),
    prisma.user.count({ where: { role: "STEWARD", status: "ACTIVE" } }),
    prisma.treePlot.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, name: true },
    }),
    prisma.stewardAssignment.findMany({
      where: { active: true },
      select: { plotId: true },
    }),
    prisma.fieldVisit.findMany({
      take: 5,
      orderBy: { visitedAt: "desc" },
      include: {
        steward: { select: { fullName: true } },
        plot: { select: { name: true } },
      },
    }),
    prisma.investorAccessCode.findMany({
      where: { assignedEmail: { not: null } },
      take: 3,
      orderBy: { createdAt: "desc" },
      include: { redeemedBy: { select: { fullName: true } } },
    }),
  ]);

  const assignedPlotIds = new Set(assignments.map((a) => a.plotId));
  const unassignedPlots = plots.filter((p) => !assignedPlotIds.has(p.id));

  const healthyCount = totalTrees - atRiskTrees;
  const healthPercent = totalTrees > 0 ? Math.round((healthyCount / totalTrees) * 100) : 0;
  const atRiskPercent = totalTrees > 0 ? Math.round((atRiskTrees / totalTrees) * 1000) / 10 : 0;

  const needsAttention: Array<{ id: string; title: string; detail: string; level: string }> = [];

  for (const plot of unassignedPlots.slice(0, 3)) {
    needsAttention.push({
      id: `plot-${plot.id}`,
      title: `${plot.name} has no steward`,
      detail: "Assign a steward to begin field monitoring",
      level: "ACTION_REQUIRED",
    });
  }

  if (pendingCodes > 0) {
    needsAttention.push({
      id: "pending-codes",
      title: `${pendingCodes} co-planter code${pendingCodes > 1 ? "s" : ""} awaiting redemption`,
      detail: "Share codes with co-planters so they can unlock portfolio access",
      level: "MONITORING",
    });
  }

  if (atRiskTrees > 0) {
    needsAttention.push({
      id: "at-risk-trees",
      title: `${atRiskTrees} tree${atRiskTrees > 1 ? "s" : ""} in intensive care or dead`,
      detail: "Review grove health and schedule steward visits",
      level: atRiskTrees >= 5 ? "URGENT" : "MONITORING",
    });
  }

  const recentActivity = [
    ...recentVisits.map((visit) => ({
      id: visit.id,
      title: `${visit.steward.fullName} completed a field visit`,
      detail: visit.plot.name,
      time: visit.visitedAt.toISOString(),
    })),
    ...recentCodes.map((code) => ({
      id: code.id,
      title: code.redeemedBy
        ? `${code.redeemedBy.fullName} redeemed co-planter access`
        : `Co-Planter code created for ${code.assignedEmail}`,
      detail: code.code,
      time: (code.redeemedAt ?? code.createdAt).toISOString(),
    })),
  ]
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 6);

  return res.json({
    stats: {
      unassignedPlots: unassignedPlots.length,
      activePlots,
      totalTrees,
      atRiskPercent,
      healthPercent,
      visitsThisWeek,
      pendingInvestorCodes: pendingCodes,
      activeStewards: stewards,
    },
    needsAttention,
    recentActivity,
  });
});

adminRouter.get("/investor-invites", async (_req, res) => {
  const invites = await prisma.investorAccessCode.findMany({
    where: { assignedEmail: { not: null } },
    include: {
      redeemedBy: { select: { id: true, fullName: true, email: true } },
      createdBy: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return res.json({ invites: invites.map(serializeInvite) });
});

adminRouter.post("/investor-invites", async (req: AuthedRequest, res) => {
  const parsed = createInvestorInviteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const assignedEmail = normalizeEmail(parsed.data.email);
  const expiresAt = parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null;

  if (expiresAt && Number.isNaN(expiresAt.getTime())) {
    return res.status(400).json({ error: "Invalid expiry date" });
  }

  const existingUser = await prisma.user.findUnique({ where: { email: assignedEmail } });
  if (existingUser && existingUser.role !== "USER") {
    return res.status(409).json({
      error: "This email already belongs to an account with co-planter or staff access",
    });
  }

  const pendingInvite = await prisma.investorAccessCode.findFirst({
    where: {
      assignedEmail,
      redeemedById: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  });

  if (pendingInvite) {
    return res.status(409).json({
      error: "A pending co-planter access code already exists for this email",
      code: pendingInvite.code,
    });
  }

  const code = await generateUniqueInvestorCode();
  const invite = await prisma.investorAccessCode.create({
    data: {
      code,
      assignedEmail,
      label: parsed.data.label,
      createdById: req.user!.id,
      expiresAt,
    },
    include: {
      redeemedBy: { select: { id: true, fullName: true, email: true } },
      createdBy: { select: { id: true, fullName: true } },
    },
  });

  return res.status(201).json({ invite: serializeInvite(invite) });
});

adminRouter.get("/steward-applications", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const applications = await prisma.stewardApplication.findMany({
    where: status ? { status: status as "PENDING" | "APPROVED" | "REJECTED" } : undefined,
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true, role: true } },
      reviewedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return res.json({
    applications: applications.map((application) => ({
      id: application.id,
      status: application.status,
      motivation: application.motivation,
      experience: application.experience,
      documentsUrl: application.documentsUrl,
      rejectReason: application.rejectReason,
      reviewedAt: application.reviewedAt?.toISOString() ?? null,
      createdAt: application.createdAt.toISOString(),
      user: application.user,
      reviewedBy: application.reviewedBy,
    })),
  });
});

adminRouter.patch("/steward-applications/:id", async (req: AuthedRequest, res) => {
  const applicationId = req.params.id;
  if (typeof applicationId !== "string") {
    return res.status(400).json({ error: "Invalid application id" });
  }

  const parsed = reviewStewardApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const application = await prisma.stewardApplication.findUnique({
    where: { id: applicationId },
    include: { user: true },
  });
  if (!application) {
    return res.status(404).json({ error: "Application not found" });
  }
  if (application.status !== "PENDING") {
    return res.status(409).json({ error: "Application has already been reviewed" });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const nextApplication = await tx.stewardApplication.update({
      where: { id: application.id },
      data: {
        status: parsed.data.status,
        rejectReason: parsed.data.status === "REJECTED" ? parsed.data.rejectReason ?? null : null,
        reviewedById: req.user!.id,
        reviewedAt: new Date(),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true, role: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });

    if (parsed.data.status === "APPROVED") {
      await tx.user.update({
        where: { id: application.userId },
        data: { role: "STEWARD" },
      });
    }

    return nextApplication;
  });

  await createNotification(application.userId, "STEWARD_APPLICATION_REVIEWED", {
    title:
      parsed.data.status === "APPROVED"
        ? "Steward application approved"
        : "Steward application rejected",
    body:
      parsed.data.status === "APPROVED"
        ? "You can now access steward tools in the mobile app."
        : parsed.data.rejectReason ?? "Your application was not approved at this time.",
  });

  return res.json({
    application: {
      id: updated.id,
      status: updated.status,
      motivation: updated.motivation,
      experience: updated.experience,
      documentsUrl: updated.documentsUrl,
      rejectReason: updated.rejectReason,
      reviewedAt: updated.reviewedAt?.toISOString() ?? null,
      createdAt: updated.createdAt.toISOString(),
      user: updated.user,
      reviewedBy: updated.reviewedBy,
    },
  });
});

adminRouter.get("/stewards", async (req, res) => {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? "10"), 10) || 10));
  const skip = (page - 1) * pageSize;

  const [stewards, total] = await Promise.all([
    prisma.user.findMany({
      where: { role: "STEWARD" },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        status: true,
        profileImageUrl: true,
        createdAt: true,
        stewardAssignments: {
          where: { active: true },
          select: { plot: { select: { id: true, name: true } } },
        },
        fieldVisits: {
          take: 1,
          orderBy: { visitedAt: "desc" },
          select: { visitedAt: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.user.count({ where: { role: "STEWARD" } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return res.json({
    stewards: stewards.map((steward) => ({
      id: steward.id,
      fullName: steward.fullName,
      email: steward.email,
      phone: steward.phone,
      status: steward.status,
      profileImageUrl: steward.profileImageUrl,
      createdAt: steward.createdAt.toISOString(),
      plotsAssigned: steward.stewardAssignments.map((a) => a.plot),
      lastVisitAt: steward.fieldVisits[0]?.visitedAt.toISOString() ?? null,
    })),
    pagination: {
      page: Math.min(page, totalPages),
      pageSize,
      total,
      totalPages,
    },
  });
});

adminRouter.post("/stewards", async (req: AuthedRequest, res) => {
  const parsed = createStewardAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const email = normalizeEmail(parsed.data.email);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(409).json({ error: "A user with this email already exists" });
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const steward = await prisma.user.create({
    data: {
      fullName: parsed.data.fullName,
      email,
      phone: parsed.data.phone,
      passwordHash,
      role: "STEWARD",
      status: "ACTIVE",
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      status: true,
      profileImageUrl: true,
      createdAt: true,
    },
  });

  let profileImageUrl: string | null = null;
  if (parsed.data.profileImage) {
    try {
      profileImageUrl = await saveProfileImage(steward.id, parsed.data.profileImage);
      await prisma.user.update({
        where: { id: steward.id },
        data: { profileImageUrl },
      });
    } catch (err) {
      await prisma.user.delete({ where: { id: steward.id } });
      const message = err instanceof Error ? err.message : "Failed to save profile image";
      return res.status(400).json({ error: message });
    }
  }

  return res.status(201).json({
    steward: {
      ...steward,
      profileImageUrl,
      createdAt: steward.createdAt.toISOString(),
      label: parsed.data.label ?? null,
    },
  });
});

adminRouter.get("/users", async (req, res) => {
  const role = typeof req.query.role === "string" ? req.query.role : undefined;
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? "10"), 10) || 10));
  const skip = (page - 1) * pageSize;

  const where = {
    ...(role && role !== "ALL" ? { role: role as "USER" | "INVESTOR" | "STEWARD" | "ADMIN" } : {}),
    ...(search
      ? {
          OR: [
            { fullName: { contains: search } },
            { email: { contains: search } },
          ],
        }
      : {}),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return res.json({
    users: users.map((user) => ({
      ...user,
      createdAt: user.createdAt.toISOString(),
    })),
    pagination: {
      page: Math.min(page, totalPages),
      pageSize,
      total,
      totalPages,
    },
  });
});

adminRouter.patch("/users/:id/status", async (req, res) => {
  const parsed = updateUserStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const user = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.role === "ADMIN") {
    return res.status(400).json({ error: "Cannot change status of admin accounts" });
  }

  const updated = await prisma.user.update({
    where: { id: req.params.id },
    data: { status: parsed.data.status },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });

  if (parsed.data.status === "SUSPENDED") {
    await prisma.userSession.updateMany({
      where: { userId: req.params.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  return res.json({
    user: { ...updated, createdAt: updated.createdAt.toISOString() },
  });
});

adminRouter.get("/investors", async (_req, res) => {
  const investors = await prisma.user.findMany({
    where: { role: "INVESTOR", status: "ACTIVE" },
    select: { id: true, fullName: true, email: true },
    orderBy: { fullName: "asc" },
  });
  return res.json({ investors });
});

function serializePlot(plot: {
  id: string;
  name: string;
  hectares: { toString(): string } | number;
  centerLat: { toString(): string } | number;
  centerLng: { toString(): string } | number;
  species: string | null;
  status: string;
  plantingDate: Date | null;
  createdAt: Date;
  boundaryGeojson?: unknown;
  _count?: { trees: number };
  trees?: Array<{ status: string }>;
}) {
  const trees = plot.trees ?? [];
  const treeCount = plot._count?.trees ?? trees.length;
  const healthyCount = trees.filter((t) => t.status === "HEALTHY").length;
  const monitoringCount = trees.filter((t) => t.status === "MONITORING").length;
  const atRiskCount = trees.filter((t) => t.status === "AT_RISK" || t.status === "DEAD").length;

  return {
    id: plot.id,
    name: plot.name,
    hectares: Number(plot.hectares),
    centerLat: Number(plot.centerLat),
    centerLng: Number(plot.centerLng),
    species: plot.species,
    status: plot.status,
    plantingDate: plot.plantingDate?.toISOString() ?? null,
    createdAt: plot.createdAt.toISOString(),
    boundaryGeojson: plot.boundaryGeojson ?? null,
    treeCount,
    healthyCount,
    monitoringCount,
    atRiskCount,
  };
}

adminRouter.get("/plots", async (_req, res) => {
  const plots = await prisma.treePlot.findMany({
    include: {
      trees: { select: { status: true } },
    },
    orderBy: { name: "asc" },
  });

  const plotIds = plots.map((p) => p.id);
  const [investorsMap, stewardsMap] = await Promise.all([
    getPlotInvestorsMap(plotIds),
    getPlotStewardsMap(plotIds),
  ]);

  return res.json({
    plots: plots.map((plot) => {
      const serialized = serializePlot(plot);
      const investors = investorsMap.get(plot.id) ?? [];
      const stewards = stewardsMap.get(plot.id) ?? [];
      return {
        ...serialized,
        investors,
        stewards,
        investorCount: investors.length,
        stewardCount: stewards.length,
        hasBoundary: Boolean(plot.boundaryGeojson),
        fillColor: plotHealthColor(serialized.healthyCount, serialized.monitoringCount, serialized.atRiskCount),
      };
    }),
  });
});

adminRouter.post("/plots", async (req, res) => {
  const parsed = createPlotSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const plot = await prisma.treePlot.create({
    data: {
      name: parsed.data.name,
      hectares: parsed.data.hectares,
      centerLat: parsed.data.centerLat,
      centerLng: parsed.data.centerLng,
      species: parsed.data.species,
      status: parsed.data.status,
      plantingDate: parsed.data.plantingDate ? new Date(parsed.data.plantingDate) : null,
    },
    include: { trees: { select: { status: true } } },
  });

  return res.status(201).json({ plot: serializePlot(plot) });
});

adminRouter.patch("/plots/:id", async (req, res) => {
  const parsed = updatePlotSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const existing = await prisma.treePlot.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ error: "Plot not found" });
  }

  const plot = await prisma.treePlot.update({
    where: { id: req.params.id },
    data: {
      ...(parsed.data.name != null ? { name: parsed.data.name } : {}),
      ...(parsed.data.hectares != null ? { hectares: parsed.data.hectares } : {}),
      ...(parsed.data.centerLat != null ? { centerLat: parsed.data.centerLat } : {}),
      ...(parsed.data.centerLng != null ? { centerLng: parsed.data.centerLng } : {}),
      ...(parsed.data.species !== undefined ? { species: parsed.data.species } : {}),
      ...(parsed.data.status != null ? { status: parsed.data.status } : {}),
      ...(parsed.data.plantingDate !== undefined
        ? { plantingDate: parsed.data.plantingDate ? new Date(parsed.data.plantingDate) : null }
        : {}),
      ...(req.body?.boundaryGeojson !== undefined
        ? { boundaryGeojson: req.body.boundaryGeojson }
        : {}),
    },
    include: { trees: { select: { status: true } } },
  });

  return res.json({ plot: serializePlot(plot) });
});

adminRouter.get("/investments", async (_req, res) => {
  const investments = await prisma.investment.findMany({
    include: {
      investor: { select: { id: true, fullName: true, email: true } },
      plot: { select: { id: true, name: true, hectares: true } },
    },
    orderBy: { investedAt: "desc" },
  });

  return res.json({
    investments: investments.map((inv) => ({
      id: inv.id,
      investor: inv.investor,
      plot: {
        id: inv.plot.id,
        name: inv.plot.name,
        hectares: Number(inv.plot.hectares),
      },
      hectaresOwned: Number(inv.hectaresOwned),
      amountPaid: inv.amountPaid != null ? Number(inv.amountPaid) : null,
      investedAt: inv.investedAt.toISOString(),
    })),
  });
});

adminRouter.post("/investments", async (req, res) => {
  const parsed = createInvestmentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const [investor, plot] = await Promise.all([
    prisma.user.findUnique({ where: { id: parsed.data.investorId } }),
    prisma.treePlot.findUnique({ where: { id: parsed.data.plotId } }),
  ]);

  if (!investor || investor.role !== "INVESTOR") {
    return res.status(400).json({ error: "Invalid co-planter" });
  }
  if (!plot) return res.status(404).json({ error: "Plot not found" });

  const existingInvestment = await prisma.investment.findFirst({
    where: { investorId: parsed.data.investorId, plotId: parsed.data.plotId },
  });
  if (existingInvestment) {
    return res.status(409).json({ error: "This co-planter already has an investment in this plot" });
  }

  const allocated = await prisma.investment.aggregate({
    where: { plotId: parsed.data.plotId },
    _sum: { hectaresOwned: true },
  });
  const allocatedHectares = Number(allocated._sum.hectaresOwned ?? 0);
  const plotHectares = Number(plot.hectares);
  if (allocatedHectares + parsed.data.hectaresOwned > plotHectares) {
    return res.status(400).json({
      error: `Investment exceeds plot capacity. ${(plotHectares - allocatedHectares).toFixed(4)} ha remaining.`,
    });
  }

  const investment = await prisma.investment.create({
    data: {
      investorId: parsed.data.investorId,
      plotId: parsed.data.plotId,
      hectaresOwned: parsed.data.hectaresOwned,
      amountPaid: parsed.data.amountPaid,
    },
    include: {
      investor: { select: { id: true, fullName: true, email: true } },
      plot: { select: { id: true, name: true, hectares: true } },
    },
  });

  return res.status(201).json({
    investment: {
      id: investment.id,
      investor: investment.investor,
      plot: {
        id: investment.plot.id,
        name: investment.plot.name,
        hectares: Number(investment.plot.hectares),
      },
      hectaresOwned: Number(investment.hectaresOwned),
      amountPaid: investment.amountPaid != null ? Number(investment.amountPaid) : null,
      investedAt: investment.investedAt.toISOString(),
    },
  });
});

adminRouter.get("/assignments", async (_req, res) => {
  const assignments = await prisma.stewardAssignment.findMany({
    include: {
      steward: { select: { id: true, fullName: true, email: true } },
      plot: { select: { id: true, name: true } },
      assignedBy: { select: { fullName: true } },
    },
    orderBy: { assignedAt: "desc" },
  });

  return res.json({
    assignments: assignments.map((a) => ({
      id: a.id,
      steward: a.steward,
      plot: a.plot,
      assignedBy: a.assignedBy.fullName,
      assignedAt: a.assignedAt.toISOString(),
      active: a.active,
    })),
  });
});

adminRouter.post("/assignments", async (req: AuthedRequest, res) => {
  const parsed = createAssignmentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const [steward, plot] = await Promise.all([
    prisma.user.findUnique({ where: { id: parsed.data.stewardId } }),
    prisma.treePlot.findUnique({ where: { id: parsed.data.plotId } }),
  ]);

  if (!steward || steward.role !== "STEWARD") {
    return res.status(400).json({ error: "Invalid steward" });
  }
  if (!plot) return res.status(404).json({ error: "Plot not found" });

  const assignment = await prisma.stewardAssignment.upsert({
    where: {
      stewardId_plotId: {
        stewardId: parsed.data.stewardId,
        plotId: parsed.data.plotId,
      },
    },
    create: {
      stewardId: parsed.data.stewardId,
      plotId: parsed.data.plotId,
      assignedById: req.user!.id,
      active: true,
    },
    update: {
      active: true,
      assignedById: req.user!.id,
      assignedAt: new Date(),
    },
    include: {
      steward: { select: { id: true, fullName: true, email: true } },
      plot: { select: { id: true, name: true } },
      assignedBy: { select: { fullName: true } },
    },
  });

  return res.status(201).json({
    assignment: {
      id: assignment.id,
      steward: assignment.steward,
      plot: assignment.plot,
      assignedBy: assignment.assignedBy.fullName,
      assignedAt: assignment.assignedAt.toISOString(),
      active: assignment.active,
    },
  });
});

adminRouter.patch("/assignments/:id", async (req, res) => {
  const active = req.body?.active;
  if (typeof active !== "boolean") {
    return res.status(400).json({ error: "active must be a boolean" });
  }

  const assignment = await prisma.stewardAssignment.update({
    where: { id: req.params.id },
    data: { active },
    include: {
      steward: { select: { id: true, fullName: true, email: true } },
      plot: { select: { id: true, name: true } },
      assignedBy: { select: { fullName: true } },
    },
  });

  return res.json({
    assignment: {
      id: assignment.id,
      steward: assignment.steward,
      plot: assignment.plot,
      assignedBy: assignment.assignedBy.fullName,
      assignedAt: assignment.assignedAt.toISOString(),
      active: assignment.active,
    },
  });
});

adminRouter.get("/trees", async (req, res) => {
  const plotId = typeof req.query.plotId === "string" ? req.query.plotId : undefined;
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? "10"), 10) || 10));
  const skip = (page - 1) * pageSize;

  const where = {
    ...(plotId ? { plotId } : {}),
    ...(status ? { status: status as "HEALTHY" | "MONITORING" | "AT_RISK" | "DEAD" } : {}),
  };

  const [trees, total] = await Promise.all([
    prisma.tree.findMany({
      where,
      include: {
        plot: { select: { name: true } },
        updatedBySteward: { select: { fullName: true } },
      },
      orderBy: { tagCode: "asc" },
      skip,
      take: pageSize,
    }),
    prisma.tree.count({ where }),
  ]);

  const plotIds = [...new Set(trees.map((t) => t.plotId))];
  const investorsMap = await getPlotInvestorsMap(plotIds);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return res.json({
    trees: trees.map((tree) => ({
      id: tree.id,
      tag: tree.tagCode,
      species: tree.species,
      plot: tree.plot.name,
      plotId: tree.plotId,
      status: tree.status,
      lat: Number(tree.lat),
      lng: Number(tree.lng),
      height: tree.heightM != null ? Number(tree.heightM) : null,
      soilMoisture: tree.soilMoistureLevel,
      lastMeasuredAt: tree.lastMeasuredAt?.toISOString() ?? null,
      updatedBy: tree.updatedBySteward?.fullName ?? null,
      owners: investorsMap.get(tree.plotId) ?? [],
    })),
    pagination: {
      page: Math.min(page, totalPages),
      pageSize,
      total,
      totalPages,
    },
  });
});

adminRouter.get("/visits", async (req, res) => {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? "10"), 10) || 10));
  const skip = (page - 1) * pageSize;

  const [visits, total] = await Promise.all([
    prisma.fieldVisit.findMany({
      include: {
        steward: { select: { fullName: true, profileImageUrl: true } },
        plot: { select: { id: true, name: true } },
        tree: { select: { tagCode: true, species: true } },
        photos: { select: { id: true, storageUrl: true }, take: 3 },
      },
      orderBy: { visitedAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.fieldVisit.count(),
  ]);

  const plotIds = [...new Set(visits.map((v) => v.plot.id))];
  const investorsMap = await getPlotInvestorsMap(plotIds);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return res.json({
    visits: visits.map((visit) => ({
      id: visit.id,
      steward: visit.steward.fullName,
      stewardPhoto: visit.steward.profileImageUrl,
      plot: visit.plot.name,
      plotId: visit.plot.id,
      tree: visit.tree?.tagCode ?? null,
      treeSpecies: visit.tree?.species ?? null,
      visitedAt: visit.visitedAt.toISOString(),
      lat: Number(visit.lat),
      lng: Number(visit.lng),
      accuracyM: visit.accuracyM != null ? Number(visit.accuracyM) : null,
      notes: visit.notes,
      healthScore: visit.healthScore,
      syncStatus: visit.syncStatus,
      photoCount: visit.photos.length,
      photos: visit.photos.map((p) => p.storageUrl),
      plotOwners: investorsMap.get(visit.plot.id) ?? [],
    })),
    pagination: {
      page: Math.min(page, totalPages),
      pageSize,
      total,
      totalPages,
    },
  });
});

adminRouter.get("/map", async (_req, res) => {
  const [plots, trees, investments] = await Promise.all([
    prisma.treePlot.findMany({
      include: { trees: { select: { status: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.tree.findMany({
      select: {
        id: true,
        tagCode: true,
        plotId: true,
        lat: true,
        lng: true,
        status: true,
        species: true,
        heightM: true,
        soilMoistureLevel: true,
        lastMeasuredAt: true,
        ageYears: true,
        plantedAt: true,
        plot: { select: { name: true } },
        updatedBySteward: { select: { fullName: true } },
      },
    }),
    prisma.investment.findMany({
      include: { investor: { select: { fullName: true, email: true } } },
    }),
  ]);

  const investorsByPlot = new Map<string, Array<{ fullName: string; email: string; hectaresOwned: number }>>();
  for (const inv of investments) {
    const list = investorsByPlot.get(inv.plotId) ?? [];
    list.push({
      fullName: inv.investor.fullName,
      email: inv.investor.email,
      hectaresOwned: Number(inv.hectaresOwned),
    });
    investorsByPlot.set(inv.plotId, list);
  }

  const treeIds = trees.map((t) => t.id);
  const photoMap = await getLatestTreePhotoMap(treeIds);

  return res.json({
    plots: plots.map((plot) => {
      const treeList = plot.trees;
      const healthyCount = treeList.filter((t) => t.status === "HEALTHY").length;
      const monitoringCount = treeList.filter((t) => t.status === "MONITORING").length;
      const atRiskCount = treeList.filter((t) => t.status === "AT_RISK" || t.status === "DEAD").length;
      return {
        id: plot.id,
        name: plot.name,
        centerLat: Number(plot.centerLat),
        centerLng: Number(plot.centerLng),
        hectares: Number(plot.hectares),
        boundaryGeojson: plot.boundaryGeojson,
        status: plot.status,
        species: plot.species,
        treeCount: treeList.length,
        healthyCount,
        monitoringCount,
        atRiskCount,
        fillColor: plotHealthColor(healthyCount, monitoringCount, atRiskCount),
        investors: investorsByPlot.get(plot.id) ?? [],
      };
    }),
    trees: trees.map((tree) => ({
      id: tree.id,
      tag: tree.tagCode,
      plotId: tree.plotId,
      plot: tree.plot.name,
      lat: Number(tree.lat),
      lng: Number(tree.lng),
      status: tree.status,
      species: tree.species,
      height: tree.heightM != null ? Number(tree.heightM) : null,
      soilMoisture: tree.soilMoistureLevel,
      ageYears: tree.ageYears != null ? Number(tree.ageYears) : null,
      plantedAt: tree.plantedAt?.toISOString() ?? null,
      lastMeasuredAt: tree.lastMeasuredAt?.toISOString() ?? null,
      updatedBy: tree.updatedBySteward?.fullName ?? null,
      owners: (investorsByPlot.get(tree.plotId) ?? []).map((o) => ({
        fullName: o.fullName,
        hectaresOwned: o.hectaresOwned,
      })),
      photoUrl: photoMap.get(tree.id) ?? null,
    })),
  });
});

adminRouter.get("/inoculations", async (req, res) => {
  const plotId = typeof req.query.plotId === "string" ? req.query.plotId : undefined;
  const events = await prisma.inoculationEvent.findMany({
    where: plotId ? { plotId } : undefined,
    include: {
      steward: { select: { fullName: true, email: true } },
      tree: { select: { tagCode: true, species: true } },
      plot: { select: { name: true } },
    },
    orderBy: { performedAt: "desc" },
    take: 100,
  });

  return res.json({
    inoculations: events.map((event) => ({
      id: event.id,
      treeTag: event.tree.tagCode,
      treeSpecies: event.tree.species,
      plotId: event.plotId,
      plotName: event.plot.name,
      steward: event.steward.fullName,
      performedAt: event.performedAt.toISOString(),
      compoundBatch: event.compoundBatch,
      method: event.method,
      resinPhase: event.resinPhase,
      notes: event.notes,
      photoUrls: event.photoUrls,
    })),
  });
});

adminRouter.post("/partner-tokens", async (req: AuthedRequest, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const plotIds = Array.isArray(req.body?.plotIds)
    ? req.body.plotIds.filter((id: unknown) => typeof id === "string")
    : [];

  if (!name || plotIds.length === 0) {
    return res.status(400).json({ error: "name and plotIds are required" });
  }

  const plots = await prisma.treePlot.findMany({
    where: { id: { in: plotIds } },
    select: { id: true },
  });
  if (plots.length !== plotIds.length) {
    return res.status(400).json({ error: "One or more plot IDs are invalid" });
  }

  const rawToken = generatePartnerToken();
  const token = await prisma.partnerAccessToken.create({
    data: {
      name,
      tokenHash: hashToken(rawToken),
      plotIds,
      expiresAt: req.body?.expiresAt ? new Date(req.body.expiresAt) : null,
    },
  });

  return res.status(201).json({
    token: {
      id: token.id,
      name: token.name,
      plotIds: token.plotIds,
      active: token.active,
      expiresAt: token.expiresAt?.toISOString() ?? null,
      createdAt: token.createdAt.toISOString(),
      accessToken: rawToken,
    },
  });
});
