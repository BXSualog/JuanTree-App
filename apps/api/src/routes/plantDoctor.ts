import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { savePlantDoctorPhoto } from "../lib/plantDoctorPhotos";
import { recordTreeEvent } from "../lib/treeEvents";
import { parseDataUrlImage } from "../lib/storage/parseImage";
import { requireAuth, requireRole, type AuthedRequest } from "../middleware/auth";

export const plantDoctorRouter = Router();

const scanResultSchema = z.object({
  species: z
    .object({
      common: z.string().optional(),
      scientific: z.string().optional(),
      confidence: z.number().optional(),
      uncertain: z.boolean().optional(),
    })
    .optional(),
  health: z
    .object({
      score: z.number().optional(),
      status: z.string().optional(),
      summary: z.string().optional(),
    })
    .optional(),
  diseases: z.array(z.unknown()).optional(),
});

const createScanSchema = z.object({
  foliageImageDataUrl: z.string().min(100),
  barkImageDataUrl: z.string().min(100).optional(),
  result: scanResultSchema,
  treeId: z.string().optional(),
  treeTag: z.string().optional(),
});

const analyzeProxySchema = z.object({
  foliageImageDataUrl: z.string().min(100),
  barkImageDataUrl: z.string().min(100).optional(),
});

const labelScanSchema = z.object({
  labelStatus: z.enum(["CONFIRMED", "CORRECTED", "REJECTED"]),
  confirmedSpecies: z.string().optional(),
  confirmedDiseases: z.array(z.string()).optional(),
});

plantDoctorRouter.post("/analyze", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = analyzeProxySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const aiBaseUrl = process.env.AI_SERVICE_URL ?? "http://localhost:8000";
  const foliage = parseDataUrlImage(parsed.data.foliageImageDataUrl, 6 * 1024 * 1024);
  const form = new FormData();
  form.append(
    "image",
    new Blob([new Uint8Array(foliage.buffer)], { type: foliage.contentType }),
    `foliage.${foliage.ext}`,
  );

  if (parsed.data.barkImageDataUrl) {
    const bark = parseDataUrlImage(parsed.data.barkImageDataUrl, 6 * 1024 * 1024);
    form.append(
      "bark_image",
      new Blob([new Uint8Array(bark.buffer)], { type: bark.contentType }),
      `bark.${bark.ext}`,
    );
  }

  const response = await fetch(`${aiBaseUrl.replace(/\/$/, "")}/analyze/tree`, {
    method: "POST",
    body: form,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return res.status(response.status >= 500 ? 502 : response.status).json({
      error: typeof data.detail === "string" ? data.detail : "AI analysis failed",
    });
  }

  return res.json(data);
});

plantDoctorRouter.post("/scans", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createScanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const result = parsed.data.result;
  const species = result.species;
  const health = result.health;

  const scan = await prisma.plantDoctorScan.create({
    data: {
      userId: req.user!.id,
      foliagePhotoUrl: "",
      speciesCommon: species?.common ?? "Unknown",
      speciesScientific: species?.scientific ?? "Unknown",
      speciesConfidence: species?.confidence ?? 0,
      speciesUncertain: Boolean(species?.uncertain),
      healthScore: health?.score ?? 0,
      healthStatus: health?.status ?? "monitoring",
      diseasesJson: (result.diseases ?? []) as Prisma.InputJsonValue,
      resultJson: parsed.data.result as Prisma.InputJsonValue,
      treeId: parsed.data.treeId,
      treeTag: parsed.data.treeTag,
    },
  });

  try {
    const foliageUrl = await savePlantDoctorPhoto(
      scan.id,
      parsed.data.foliageImageDataUrl,
      "foliage",
    );
    let barkUrl: string | null = null;
    if (parsed.data.barkImageDataUrl) {
      barkUrl = await savePlantDoctorPhoto(scan.id, parsed.data.barkImageDataUrl, "bark");
    }
    const updated = await prisma.plantDoctorScan.update({
      where: { id: scan.id },
      data: { foliagePhotoUrl: foliageUrl, barkPhotoUrl: barkUrl },
    });

    if (parsed.data.treeId) {
      const tree = await prisma.tree.findUnique({
        where: { id: parsed.data.treeId },
        select: { id: true, plotId: true },
      });
      if (tree) {
        await recordTreeEvent({
          treeId: tree.id,
          plotId: tree.plotId,
          actorId: req.user!.id,
          eventType: "SCAN",
          payload: {
            scanId: scan.id,
            healthScore: health?.score ?? 0,
            healthStatus: health?.status ?? "monitoring",
            speciesCommon: species?.common ?? "Unknown",
          },
        });
      }
    }

    res.status(201).json({ scan: serializeScan(updated) });
  } catch (err) {
    await prisma.plantDoctorScan.delete({ where: { id: scan.id } });
    res.status(400).json({ error: err instanceof Error ? err.message : "Failed to save photos" });
  }
});

plantDoctorRouter.get("/scans/me", requireAuth, async (req: AuthedRequest, res) => {
  const treeId = typeof req.query.treeId === "string" ? req.query.treeId : undefined;
  const scans = await prisma.plantDoctorScan.findMany({
    where: {
      userId: req.user!.id,
      ...(treeId ? { treeId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  res.json({ scans: scans.map((scan) => serializeScan(scan, { includeResult: true })) });
});

plantDoctorRouter.get(
  "/admin/scans",
  requireAuth,
  requireRole("ADMIN"),
  async (req: AuthedRequest, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const scans = await prisma.plantDoctorScan.findMany({
      where: status ? { labelStatus: status as "PENDING" | "CONFIRMED" | "CORRECTED" | "REJECTED" } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
    res.json({ scans: scans.map(serializeScanWithUser) });
  },
);

plantDoctorRouter.get(
  "/admin/scans/export",
  requireAuth,
  requireRole("ADMIN"),
  async (_req: AuthedRequest, res) => {
    const scans = await prisma.plantDoctorScan.findMany({
      where: {
        labelStatus: { in: ["CONFIRMED", "CORRECTED"] },
      },
      orderBy: { labeledAt: "desc" },
      take: 500,
    });

    const exports = scans.map((scan) => ({
      id: scan.id,
      foliagePhotoUrl: scan.foliagePhotoUrl,
      speciesScientific: scan.speciesScientific,
      confirmedSpecies: scan.confirmedSpecies,
      confirmedDiseases: scan.confirmedDiseases,
      labelStatus: scan.labelStatus,
      labeledAt: scan.labeledAt?.toISOString() ?? null,
    }));

    res.json({ exports });
  },
);

plantDoctorRouter.patch(
  "/admin/scans/:id/label",
  requireAuth,
  requireRole("ADMIN"),
  async (req: AuthedRequest, res) => {
    const parsed = labelScanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    const scanId = req.params.id;
    if (typeof scanId !== "string") {
      res.status(400).json({ error: "Invalid scan id" });
      return;
    }

    const scan = await prisma.plantDoctorScan.update({
      where: { id: scanId },
      data: {
        labelStatus: parsed.data.labelStatus,
        confirmedSpecies: parsed.data.confirmedSpecies,
        confirmedDiseases: parsed.data.confirmedDiseases ?? undefined,
        labeledById: req.user!.id,
        labeledAt: new Date(),
      },
    });
    res.json({ scan: serializeScan(scan) });
  },
);

function serializeScan(
  scan: {
    id: string;
    foliagePhotoUrl: string;
    barkPhotoUrl: string | null;
    speciesCommon: string;
    speciesScientific: string;
    speciesConfidence: { toNumber?: () => number } | number;
    speciesUncertain: boolean;
    healthScore: number;
    healthStatus: string;
    diseasesJson: unknown;
    resultJson?: unknown;
    treeId?: string | null;
    treeTag?: string | null;
    labelStatus: string;
    confirmedSpecies: string | null;
    confirmedDiseases: unknown;
    labeledAt: Date | null;
    createdAt: Date;
  },
  options?: { includeResult?: boolean },
) {
  const confidence =
    typeof scan.speciesConfidence === "number"
      ? scan.speciesConfidence
      : scan.speciesConfidence.toNumber?.() ?? 0;

  return {
    id: scan.id,
    foliagePhotoUrl: scan.foliagePhotoUrl,
    barkPhotoUrl: scan.barkPhotoUrl,
    speciesCommon: scan.speciesCommon,
    speciesScientific: scan.speciesScientific,
    speciesConfidence: confidence,
    speciesUncertain: scan.speciesUncertain,
    healthScore: scan.healthScore,
    healthStatus: scan.healthStatus,
    diseases: scan.diseasesJson,
    resultJson: options?.includeResult ? scan.resultJson : undefined,
    treeId: scan.treeId ?? null,
    treeTag: scan.treeTag ?? null,
    labelStatus: scan.labelStatus,
    confirmedSpecies: scan.confirmedSpecies,
    confirmedDiseases: scan.confirmedDiseases,
    labeledAt: scan.labeledAt?.toISOString() ?? null,
    createdAt: scan.createdAt.toISOString(),
  };
}

function serializeScanWithUser(
  scan: Parameters<typeof serializeScan>[0] & {
    user: { id: string; fullName: string; email: string };
  },
) {
  return { ...serializeScan(scan), user: scan.user };
}
