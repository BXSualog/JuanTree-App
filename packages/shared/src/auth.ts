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

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
  })
  .refine((data) => data.fullName !== undefined || data.phone !== undefined, {
    message: "At least one field is required",
  });

export const investorCreateInvestmentSchema = z.object({
  plotId: z.string().min(1),
  hectaresOwned: z.number().positive().max(10000),
});

export const notificationPrefsSchema = z.object({
  messages: z.boolean(),
  fieldVisits: z.boolean(),
  healthAlerts: z.boolean(),
  pushEnabled: z.boolean(),
});

export const registerDeviceTokenSchema = z.object({
  token: z.string().trim().min(8).max(512),
  platform: z.enum(["ios", "android", "web"]),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type RedeemInvestorCodeInput = z.infer<typeof redeemInvestorCodeSchema>;
export type CreateInvestorInviteInput = z.infer<typeof createInvestorInviteSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type InvestorCreateInvestmentInput = z.infer<typeof investorCreateInvestmentSchema>;
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;
export type RegisterDeviceTokenInput = z.infer<typeof registerDeviceTokenSchema>;

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  messages: true,
  fieldVisits: true,
  healthAlerts: true,
  pushEnabled: true,
};
