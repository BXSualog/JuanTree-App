import { z } from "zod";

export const updateUserStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export const createPlotSchema = z.object({
  name: z.string().trim().min(2).max(120),
  hectares: z.number().positive().max(10000),
  centerLat: z.number().min(-90).max(90),
  centerLng: z.number().min(-180).max(180),
  species: z.string().trim().max(120).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "PLANTING"]).default("ACTIVE"),
  plantingDate: z.string().datetime().optional(),
});

export const updatePlotSchema = createPlotSchema.partial();

export const createStewardAccountSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  phone: z.string().trim().max(30).optional(),
  label: z.string().trim().max(120).optional(),
  profileImage: z
    .string()
    .regex(/^data:image\/(jpeg|jpg|png|webp);base64,/, "Profile image must be a JPEG, PNG, or WebP data URL")
    .max(3_000_000, "Profile image is too large")
    .optional(),
});

export const createAssignmentSchema = z.object({
  stewardId: z.string().min(1),
  plotId: z.string().min(1),
});

export const createInvestmentSchema = z.object({
  investorId: z.string().min(1),
  plotId: z.string().min(1),
  hectaresOwned: z.number().positive().max(10000),
  amountPaid: z.number().nonnegative().optional(),
});

export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type CreatePlotInput = z.infer<typeof createPlotSchema>;
export type UpdatePlotInput = z.infer<typeof updatePlotSchema>;
export type CreateStewardAccountInput = z.infer<typeof createStewardAccountSchema>;
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type CreateInvestmentInput = z.infer<typeof createInvestmentSchema>;

export const reviewStewardApplicationSchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED"]),
    rejectReason: z.string().trim().min(10).max(2000).optional(),
  })
  .refine((data) => data.status !== "REJECTED" || Boolean(data.rejectReason?.trim()), {
    message: "Reject reason is required when rejecting an application",
    path: ["rejectReason"],
  });

export type ReviewStewardApplicationInput = z.infer<typeof reviewStewardApplicationSchema>;
