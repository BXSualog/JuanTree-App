import crypto from "crypto";
import jwt from "jsonwebtoken";
import { SESSION_DAYS, type AuthUser } from "@juantreeph/shared";

const ACCESS_EXPIRY = "15m";

function getSecrets() {
  const accessSecret = process.env.JWT_ACCESS_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;
  if (!accessSecret || !refreshSecret) {
    throw new Error("JWT secrets are not configured");
  }
  return { accessSecret, refreshSecret };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createAccessToken(user: AuthUser): string {
  const { accessSecret } = getSecrets();
  return jwt.sign(user, accessSecret, { expiresIn: ACCESS_EXPIRY });
}

export function createRefreshToken(userId: string): string {
  const { refreshSecret } = getSecrets();
  return jwt.sign({ sub: userId, type: "refresh" }, refreshSecret, {
    expiresIn: `${SESSION_DAYS}d`,
  });
}

export function verifyAccessToken(token: string): AuthUser {
  const { accessSecret } = getSecrets();
  return jwt.verify(token, accessSecret) as AuthUser;
}

export function verifyRefreshToken(token: string): { sub: string } {
  const { refreshSecret } = getSecrets();
  const payload = jwt.verify(token, refreshSecret) as { sub: string; type?: string };
  if (payload.type !== "refresh") {
    throw new Error("Invalid refresh token");
  }
  return { sub: payload.sub };
}

export function getSessionExpiry(): Date {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SESSION_DAYS);
  return expiresAt;
}
