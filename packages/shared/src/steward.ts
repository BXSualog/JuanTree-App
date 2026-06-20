import { z } from "zod";
import { TREE_STATUSES } from "./types";

export const treeStatusSchema = z.enum(TREE_STATUSES);

export const createStewardTreeSchema = z.object({
  plotId: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  species: z.string().trim().min(1).max(120),
});

export type CreateStewardTreeInput = z.infer<typeof createStewardTreeSchema>;

export const updateStewardTreeSchema = z.object({
  heightM: z.number().positive().max(200).optional(),
  diameterCm: z.number().positive().max(500).optional(),
  canopySizeM: z.number().positive().max(100).optional(),
  soilMoistureLevel: z.number().int().min(1).max(5).optional(),
  status: treeStatusSchema.optional(),
  healthScore: z.number().int().min(1).max(5).optional(),
  notes: z.string().trim().max(2000).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  accuracyM: z.number().positive().optional(),
});

export type UpdateStewardTreeInput = z.infer<typeof updateStewardTreeSchema>;

export const createFieldVisitSchema = z.object({
  plotId: z.string().min(1),
  treeId: z.string().optional(),
  clientVisitId: z.string().trim().min(8).max(120).optional(),
  visitedAt: z.string().datetime().optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().positive().optional(),
  notes: z.string().trim().max(2000).optional(),
  healthScore: z.number().int().min(1).max(5).optional(),
  heightM: z.number().positive().max(200).optional(),
  diameterCm: z.number().positive().max(500).optional(),
  canopySizeM: z.number().positive().max(100).optional(),
  soilMoistureLevel: z.number().int().min(1).max(5).optional(),
  treeStatus: treeStatusSchema.optional(),
  photoDataUrls: z.array(z.string().min(1)).max(5).optional(),
});

export const batchFieldVisitSyncSchema = z.object({
  visits: z.array(createFieldVisitSchema).min(1).max(25),
});

export type BatchFieldVisitSyncInput = z.infer<typeof batchFieldVisitSyncSchema>;

export type CreateFieldVisitInput = z.infer<typeof createFieldVisitSchema>;

export const visitPhotoSchema = z.object({
  imageDataUrl: z.string().min(1),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export type VisitPhotoInput = z.infer<typeof visitPhotoSchema>;

export const stewardApplicationSchema = z.object({
  motivation: z.string().trim().min(20).max(4000),
  experience: z.string().trim().min(20).max(4000),
  documentsUrl: z.string().url().optional(),
});

export type StewardApplicationInput = z.infer<typeof stewardApplicationSchema>;

export const createInoculationSchema = z.object({
  treeId: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  performedAt: z.string().datetime().optional(),
  compoundBatch: z.string().trim().max(120).optional(),
  method: z.string().trim().max(200).optional(),
  resinPhase: z
    .enum(["PRE_INOCULATION", "ACTIVE_INDUCTION", "POST_INOCULATION", "EXTRACTION_READY"])
    .optional(),
  notes: z.string().trim().max(2000).optional(),
  scanId: z.string().optional(),
  photoDataUrls: z.array(z.string().min(1)).max(5).optional(),
});

export type CreateInoculationInput = z.infer<typeof createInoculationSchema>;
