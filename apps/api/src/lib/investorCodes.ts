import crypto from "crypto";
import { prisma } from "./prisma";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function generateUniqueInvestorCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
    const code = `INV-${suffix}`;
    const existing = await prisma.investorAccessCode.findUnique({ where: { code } });
    if (!existing) {
      return code;
    }
  }

  throw new Error("Could not generate a unique investor access code");
}
