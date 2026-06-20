import { z } from "zod";

export const SESSION_DAYS = 7;

export const registerSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  phone: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export const redeemInvestorCodeSchema = z.object({
  code: z.string().trim().min(4).max(64),
});

export const createInvestorInviteSchema = z.object({
  email: z.string().trim().email(),
  label: z.string().trim().max(120).optional(),
  expiresAt: z.string().datetime().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type RedeemInvestorCodeInput = z.infer<typeof redeemInvestorCodeSchema>;
export type CreateInvestorInviteInput = z.infer<typeof createInvestorInviteSchema>;
