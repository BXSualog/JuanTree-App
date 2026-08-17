import {
  batchFieldVisitSyncSchema,
  createFieldVisitSchema,
  createInoculationSchema,
  createStewardTreeSchema,
  updateStewardTreeSchema,
  visitPhotoSchema,
} from "@aquillarai/shared";
import { Router } from "express";
import type { TreeStatus } from "@prisma/client";
import { applyTreeMetricsUpdate, createFieldVisitForSteward } from "../lib/fieldVisits";
import { isInsidePlotBoundary } from "../lib/geo";
import { getPlotInvestorsMap } from "../lib/plotMeta";
import { prisma } from "../lib/prisma";
import { createNotification } from "../lib/notifications";
import { recordTreeEvent } from "../lib/treeEvents";
import { formatRelativeTime, serializeTree } from "../lib/serialize";
import { saveInoculationPhotos, saveVisitPhoto, saveVisitPhotos } from "../lib/visitPhotos";
import { requireAuth, requireRole, type AuthedRequest } from "../middleware/auth";

export const stewardRouter = Router();

async function assertFieldVisitGps(input: {
  plotId: string;
  lat: number;
  lng: number;
  accuracyM?: number;
}): Promise<string | null> {
  if (input.accuracyM != null && input.accuracyM > 50) {
    return "GPS accuracy must be 50 m or better before logging a field visit.";
  }

  const plot = await prisma.treePlot.findUnique({
    where: { id: input.plotId },
    select: { boundaryGeojson: true },
  });
  if (!plot) return "Plot not found.";

  if (!isInsidePlotBoundary({ lat: input.lat, lng: input.lng }, plot.boundaryGeojson)) {
    return "GPS location is outside the plot boundary. Move inside the plot and try again.";
  }

  return null;
}

const MEASUREMENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

type FieldTaskType = "MEASURE" | "AT_RISK" | "HEALTH_CHECK";

interface FieldTask {
  id: string;
  type: FieldTaskType;
  label: string;
  count: number;
  urgent: boolean;
}

function buildFieldTasks(treesNeedingMeasurement: number, atRiskCount: number): FieldTask[] {
  const tasks: FieldTask[] = [];
  if (treesNeedingMeasurement > 0) {
    tasks.push({
      id: "measure",
      type: "MEASURE",
      label: "Trees need measurement",
      count: treesNeedingMeasurement,
      urgent: treesNeedingMeasurement >= 3,
    });
  }
  if (atRiskCount > 0) {
    tasks.push({
      id: "at-risk",
      type: "AT_RISK",
      label: "Intensive-care trees need review",
      count: atRiskCount,
      urgent: true,
    });
  }
  if (tasks.length === 0) {
    tasks.push({
      id: "up-to-date",
      type: "HEALTH_CHECK",
      label: "Routine health check",
      count: 0,
      urgent: false,
    });
  }
  return tasks;
}

function completionPercent(treeCount: number, treesNeedingMeasurement: number): number {
  if (treeCount === 0) return 100;
  const done = treeCount - treesNeedingMeasurement;
  return Math.round((done / treeCount) * 100);
}

async function getAssignedPlotIds(stewardId: string): Promise<string[]> {
  const assignments = await prisma.stewardAssignment.findMany({
    where: { stewardId, active: true },
    select: { plotId: true },
  });
  return assignments.map((assignment) => assignment.plotId);
}

async function nextTagCodeForPlot(plotId: string): Promise<string> {
  const existing = await prisma.tree.findMany({
    where: { plotId },
    select: { tagCode: true },
  });
  const numbers = existing
    .map((tree) => {
      const match = tree.tagCode.match(/^JT-(\d+)$/i);
      return match ? Number.parseInt(match[1], 10) : 0;
    })
    .filter((n) => Number.isFinite(n));
  const next = (numbers.length > 0 ? Math.max(...numbers) : 0) + 1;
  return `JT-${String(next).padStart(4, "0")}`;
}

stewardRouter.get("/assignments/me", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const assignments = await prisma.stewardAssignment.findMany({
    where: { stewardId: req.user!.id, active: true },
    include: {
      plot: {
        include: {
          trees: {
            select: { id: true, lastMeasuredAt: true, status: true },
          },
        },
      },
    },
  });

  const plotIds = assignments.map((assignment) => assignment.plot.id);
  const investorsMap = await getPlotInvestorsMap(plotIds);
  const now = Date.now();

  const mappedAssignments = assignments.map((assignment) => {
    const treeCount = assignment.plot.trees.length;
    const treesNeedingMeasurement = assignment.plot.trees.filter((tree) => {
      if (!tree.lastMeasuredAt) return true;
      return now - tree.lastMeasuredAt.getTime() > MEASUREMENT_WINDOW_MS;
    }).length;
    const atRiskCount = assignment.plot.trees.filter(
      (tree) => tree.status === "AT_RISK" || tree.status === "DEAD",
    ).length;
    const treesMeasured = treeCount - treesNeedingMeasurement;
    const percent = completionPercent(treeCount, treesNeedingMeasurement);
    const plotInvestors = investorsMap.get(assignment.plot.id) ?? [];

    return {
      id: assignment.id,
      plotId: assignment.plot.id,
      plotName: assignment.plot.name,
      treeCount,
      treesMeasured,
      treesNeedingMeasurement,
      atRiskCount,
      completionPercent: percent,
      tasks: buildFieldTasks(treesNeedingMeasurement, atRiskCount),
      investors: plotInvestors.map((investor) => ({
        id: investor.id,
        fullName: investor.fullName,
        hectaresOwned: investor.hectaresOwned,
        completionPercent: percent,
      })),
    };
  });

  const totalTrees = mappedAssignments.reduce((sum, a) => sum + a.treeCount, 0);
  const totalNeedingMeasurement = mappedAssignments.reduce(
    (sum, a) => sum + a.treesNeedingMeasurement,
    0,
  );

  return res.json({
    assignments: mappedAssignments,
    summary: {
      plotCount: assignments.length,
      overdueVisits: mappedAssignments.reduce(
        (acc, assignment) => acc + (assignment.treesNeedingMeasurement > 0 ? 1 : 0),
        0,
      ),
      totalTrees,
      totalNeedingMeasurement,
      overallCompletionPercent: completionPercent(totalTrees, totalNeedingMeasurement),
    },
  });
});

stewardRouter.get("/trees", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const assignments = await prisma.stewardAssignment.findMany({
    where: { stewardId: req.user!.id, active: true },
    select: { plotId: true },
  });
  const plotIds = assignments.map((assignment) => assignment.plotId);

  if (plotIds.length === 0) {
    return res.json({ trees: [] });
  }

  const trees = await prisma.tree.findMany({
    where: { plotId: { in: plotIds } },
    include: { plot: { select: { name: true } } },
    orderBy: { tagCode: "asc" },
  });

  return res.json({ trees: trees.map(serializeTree) });
});

stewardRouter.post("/trees", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const parsed = createStewardTreeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten().fieldErrors });
  }

  const assignedPlotIds = await getAssignedPlotIds(req.user!.id);
  if (!assignedPlotIds.includes(parsed.data.plotId)) {
    return res.status(403).json({ error: "You are not assigned to this plot." });
  }

  const plot = await prisma.treePlot.findUnique({
    where: { id: parsed.data.plotId },
    select: { id: true, name: true, species: true },
  });
  if (!plot) {
    return res.status(404).json({ error: "Plot not found." });
  }

  const tagCode = await nextTagCodeForPlot(plot.id);
  const species = parsed.data.species.trim();
  const plantedAt = new Date();

  const tree = await prisma.tree.create({
    data: {
      plotId: plot.id,
      tagCode,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      species,
      plantedAt,
      ageYears: 0,
      status: "HEALTHY",
      updatedByStewardId: req.user!.id,
      lastMeasuredAt: plantedAt,
    },
    include: { plot: { select: { name: true } } },
  });

  await recordTreeEvent({
    treeId: tree.id,
    plotId: tree.plotId,
    actorId: req.user!.id,
    eventType: "PLANTED",
    payload: { tagCode, species, lat: parsed.data.lat, lng: parsed.data.lng },
    occurredAt: plantedAt,
  });

  return res.status(201).json({
    tree: serializeTree(tree),
    auto: {
      tag: tagCode,
      ageYears: 0,
      ageLabel: "New planting",
      status: "HEALTHY",
      plantedAt: plantedAt.toISOString(),
    },
  });
});

function normalizeTagCode(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  if (/^JT-\d+$/.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/^JT-?/, "");
  if (/^\d+$/.test(digits)) {
    return `JT-${digits.padStart(4, "0")}`;
  }
  return trimmed;
}

stewardRouter.get("/trees/lookup", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const rawTag = typeof req.query.tag === "string" ? req.query.tag : "";
  if (!rawTag.trim()) {
    return res.status(400).json({ error: "Tree tag is required." });
  }

  const tagCode = normalizeTagCode(rawTag);
  const assignedPlotIds = await getAssignedPlotIds(req.user!.id);
  if (assignedPlotIds.length === 0) {
    return res.status(404).json({ error: "No assigned plots." });
  }

  const tree = await prisma.tree.findFirst({
    where: {
      plotId: { in: assignedPlotIds },
      tagCode: tagCode,
    },
    include: { plot: { select: { name: true } } },
  });

  if (!tree) {
    return res.status(404).json({ error: "Tree not found on your assigned plots." });
  }

  return res.json({ tree: serializeTree(tree) });
});

stewardRouter.patch("/trees/:id", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const treeId = req.params.id;
  if (typeof treeId !== "string") {
    return res.status(400).json({ error: "Invalid tree id" });
  }

  const parsed = updateStewardTreeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten().fieldErrors });
  }

  const assignedPlotIds = await getAssignedPlotIds(req.user!.id);
  const tree = await prisma.tree.findFirst({
    where: { id: treeId, plotId: { in: assignedPlotIds } },
    include: { plot: { select: { name: true } } },
  });
  if (!tree) {
    return res.status(404).json({ error: "Tree not found on your assigned plots." });
  }

  const visitedAt = new Date();
  const visit = await prisma.fieldVisit.create({
    data: {
      stewardId: req.user!.id,
      plotId: tree.plotId,
      treeId: tree.id,
      visitedAt,
      lat: parsed.data.lat ?? Number(tree.lat),
      lng: parsed.data.lng ?? Number(tree.lng),
      accuracyM: parsed.data.accuracyM ?? null,
      notes: parsed.data.notes?.trim() || null,
      healthScore: parsed.data.healthScore ?? null,
    },
  });

  await applyTreeMetricsUpdate(tree.id, req.user!.id, visit.id, {
    heightM: parsed.data.heightM,
    diameterCm: parsed.data.diameterCm,
    canopySizeM: parsed.data.canopySizeM,
    soilMoistureLevel: parsed.data.soilMoistureLevel,
    treeStatus: parsed.data.status,
    healthScore: parsed.data.healthScore,
  });

  const updated = await prisma.tree.findUniqueOrThrow({
    where: { id: tree.id },
    include: { plot: { select: { name: true } } },
  });

  return res.json({
    tree: serializeTree(updated),
    visit: { id: visit.id, visitedAt: visit.visitedAt.toISOString() },
  });
});

stewardRouter.get("/field-visits", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const plotId = typeof req.query.plotId === "string" ? req.query.plotId : undefined;
  const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20));
  const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;

  const visits = await prisma.fieldVisit.findMany({
    where: {
      stewardId: req.user!.id,
      ...(plotId ? { plotId } : {}),
      ...(cursor ? { id: { lt: cursor } } : {}),
    },
    include: {
      plot: { select: { name: true } },
      tree: { select: { tagCode: true, species: true } },
      photos: { select: { storageUrl: true }, take: 1 },
    },
    orderBy: { visitedAt: "desc" },
    take: limit + 1,
  });

  const hasMore = visits.length > limit;
  const page = hasMore ? visits.slice(0, limit) : visits;

  return res.json({
    visits: page.map((visit) => ({
      id: visit.id,
      plotId: visit.plotId,
      plotName: visit.plot.name,
      treeId: visit.treeId,
      treeTag: visit.tree?.tagCode ?? null,
      treeSpecies: visit.tree?.species ?? null,
      visitedAt: visit.visitedAt.toISOString(),
      time: formatRelativeTime(visit.visitedAt),
      lat: Number(visit.lat),
      lng: Number(visit.lng),
      accuracyM: visit.accuracyM != null ? Number(visit.accuracyM) : null,
      notes: visit.notes,
      healthScore: visit.healthScore,
      syncStatus: visit.syncStatus,
      photoUrl: visit.photos[0]?.storageUrl ?? null,
    })),
    nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
  });
});

stewardRouter.get("/work-summary", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [visitsThisWeek, treesMeasuredThisWeek, visitsThisMonth] = await Promise.all([
    prisma.fieldVisit.count({
      where: { stewardId: req.user!.id, visitedAt: { gte: weekAgo } },
    }),
    prisma.fieldVisit.count({
      where: { stewardId: req.user!.id, visitedAt: { gte: weekAgo }, treeId: { not: null } },
    }),
    prisma.fieldVisit.count({
      where: { stewardId: req.user!.id, visitedAt: { gte: monthAgo } },
    }),
  ]);

  return res.json({
    summary: {
      visitsThisWeek,
      treesMeasuredThisWeek,
      visitsThisMonth,
      pendingSyncCount: 0,
    },
  });
});

stewardRouter.get("/inoculation-candidates", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const assignedPlotIds = await getAssignedPlotIds(req.user!.id);
  if (assignedPlotIds.length === 0) {
    return res.json({ trees: [], urgentCount: 0 });
  }

  const trees = await prisma.tree.findMany({
    where: {
      plotId: { in: assignedPlotIds },
      status: { not: "DEAD" },
    },
    include: { plot: { select: { name: true } } },
  });

  const aquilariaTrees = trees.filter((tree) =>
    tree.species.toLowerCase().includes("aquilaria"),
  );

  const now = Date.now();
  const candidates = aquilariaTrees
    .map((tree) => {
      const ageYears =
        tree.ageYears != null
          ? Number(tree.ageYears)
          : tree.plantedAt
            ? (now - tree.plantedAt.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
            : 0;
      const dbhCm = tree.diameterCm != null ? Number(tree.diameterCm) : 0;
      const eligible = ageYears >= 5 && dbhCm >= 10;
      const urgent = eligible && ageYears >= 7 && dbhCm >= 15;
      return {
        treeId: tree.id,
        tag: tree.tagCode,
        plot: tree.plot.name,
        plotId: tree.plotId,
        ageYears: Math.round(ageYears * 10) / 10,
        dbhCm,
        healthStatus: tree.status,
        eligible,
        urgent,
      };
    })
    .filter((t) => t.eligible);

  return res.json({
    trees: candidates,
    urgentCount: candidates.filter((t) => t.urgent).length,
  });
});

stewardRouter.post(
  "/field-visits/:id/photos",
  requireAuth,
  requireRole("STEWARD"),
  async (req: AuthedRequest, res) => {
    const visitId = req.params.id;
    if (typeof visitId !== "string") {
      return res.status(400).json({ error: "Invalid visit id" });
    }

    const parsed = visitPhotoSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten().fieldErrors });
    }

    const visit = await prisma.fieldVisit.findFirst({
      where: { id: visitId, stewardId: req.user!.id },
    });
    if (!visit) {
      return res.status(404).json({ error: "Visit not found" });
    }

    const existingCount = await prisma.visitPhoto.count({ where: { visitId } });
    const storageUrl = await saveVisitPhoto(visitId, parsed.data.imageDataUrl, existingCount);

    const photo = await prisma.visitPhoto.create({
      data: {
        visitId,
        storageUrl,
        lat: parsed.data.lat ?? null,
        lng: parsed.data.lng ?? null,
        capturedAt: new Date(),
      },
    });

    return res.status(201).json({
      photo: {
        id: photo.id,
        storageUrl: photo.storageUrl,
        capturedAt: photo.capturedAt.toISOString(),
      },
    });
  },
);

stewardRouter.post("/field-visits", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const parsed = createFieldVisitSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten().fieldErrors });
  }

  const assignedPlotIds = await getAssignedPlotIds(req.user!.id);
  if (!assignedPlotIds.includes(parsed.data.plotId)) {
    return res.status(403).json({ error: "You are not assigned to this plot." });
  }

  const gpsError = await assertFieldVisitGps(parsed.data);
  if (gpsError) {
    return res.status(400).json({ error: gpsError });
  }

  if (parsed.data.treeId) {
    const tree = await prisma.tree.findFirst({
      where: {
        id: parsed.data.treeId,
        plotId: parsed.data.plotId,
      },
      select: { id: true },
    });
    if (!tree) {
      return res.status(404).json({ error: "Tree not found on this plot." });
    }
  }

  const result = await createFieldVisitForSteward(req.user!.id, req.user!.fullName, parsed.data);

  return res.status(result.deduplicated ? 200 : 201).json({
    visit: {
      id: result.visit.id,
      plotId: result.visit.plotId,
      treeId: result.visit.treeId,
      visitedAt: result.visit.visitedAt.toISOString(),
      lat: Number(result.visit.lat),
      lng: Number(result.visit.lng),
      accuracyM: result.visit.accuracyM != null ? Number(result.visit.accuracyM) : null,
      notes: result.visit.notes,
      healthScore: result.visit.healthScore,
      photoUrls: result.photoUrls,
      deduplicated: result.deduplicated,
    },
  });
});

stewardRouter.post(
  "/field-visits/batch-sync",
  requireAuth,
  requireRole("STEWARD"),
  async (req: AuthedRequest, res) => {
    const parsed = batchFieldVisitSyncSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten().fieldErrors });
    }

    const assignedPlotIds = await getAssignedPlotIds(req.user!.id);
    const results: Array<{ clientVisitId?: string; visitId: string; deduplicated: boolean }> = [];
    let synced = 0;
    let failed = 0;

    for (const visitInput of parsed.data.visits) {
      try {
        if (!assignedPlotIds.includes(visitInput.plotId)) {
          failed += 1;
          continue;
        }
        const gpsError = await assertFieldVisitGps(visitInput);
        if (gpsError) {
          failed += 1;
          continue;
        }
        const result = await createFieldVisitForSteward(req.user!.id, req.user!.fullName, visitInput);
        results.push({
          clientVisitId: visitInput.clientVisitId,
          visitId: result.visit.id,
          deduplicated: result.deduplicated,
        });
        synced += 1;
      } catch {
        failed += 1;
      }
    }

    return res.json({ synced, failed, results });
  },
);

stewardRouter.post("/inoculations", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const parsed = createInoculationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten().fieldErrors });
  }

  const assignedPlotIds = await getAssignedPlotIds(req.user!.id);
  const tree = await prisma.tree.findFirst({
    where: { id: parsed.data.treeId, plotId: { in: assignedPlotIds } },
    include: { plot: { select: { name: true } } },
  });
  if (!tree) {
    return res.status(404).json({ error: "Tree not found on your assigned plots." });
  }

  const performedAt = parsed.data.performedAt ? new Date(parsed.data.performedAt) : new Date();
  const event = await prisma.inoculationEvent.create({
    data: {
      treeId: tree.id,
      plotId: tree.plotId,
      stewardId: req.user!.id,
      scanId: parsed.data.scanId ?? null,
      performedAt,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      compoundBatch: parsed.data.compoundBatch ?? null,
      method: parsed.data.method ?? null,
      resinPhase: parsed.data.resinPhase ?? "PRE_INOCULATION",
      notes: parsed.data.notes?.trim() || null,
    },
  });

  let photoUrls: string[] = [];
  if (parsed.data.photoDataUrls?.length) {
    photoUrls = await saveInoculationPhotos(event.id, parsed.data.photoDataUrls);
    await prisma.inoculationEvent.update({
      where: { id: event.id },
      data: { photoUrls },
    });
  }

  await recordTreeEvent({
    treeId: tree.id,
    plotId: tree.plotId,
    actorId: req.user!.id,
    eventType: "INOCULATION",
    payload: {
      inoculationId: event.id,
      compoundBatch: parsed.data.compoundBatch ?? null,
      method: parsed.data.method ?? null,
      resinPhase: parsed.data.resinPhase ?? "PRE_INOCULATION",
    },
    occurredAt: performedAt,
  });

  await createNotification(req.user!.id, "INOCULATION_LOGGED", {
    title: `Inoculation recorded for ${tree.tagCode}`,
    body: `Logged in ${tree.plot.name}.`,
    plotId: tree.plotId,
    treeId: tree.id,
  });

  return res.status(201).json({
    inoculation: {
      id: event.id,
      treeId: event.treeId,
      plotId: event.plotId,
      performedAt: event.performedAt.toISOString(),
      compoundBatch: event.compoundBatch,
      method: event.method,
      resinPhase: event.resinPhase,
      notes: event.notes,
      photoUrls,
    },
  });
});

stewardRouter.get("/inoculations", requireAuth, requireRole("STEWARD"), async (req: AuthedRequest, res) => {
  const treeId = typeof req.query.treeId === "string" ? req.query.treeId : undefined;
  const assignedPlotIds = await getAssignedPlotIds(req.user!.id);

  const events = await prisma.inoculationEvent.findMany({
    where: {
      stewardId: req.user!.id,
      plotId: { in: assignedPlotIds },
      ...(treeId ? { treeId } : {}),
    },
    include: {
      tree: { select: { tagCode: true, species: true } },
      plot: { select: { name: true } },
    },
    orderBy: { performedAt: "desc" },
    take: 50,
  });

  return res.json({
    inoculations: events.map((event) => ({
      id: event.id,
      treeId: event.treeId,
      treeTag: event.tree.tagCode,
      treeSpecies: event.tree.species,
      plotId: event.plotId,
      plotName: event.plot.name,
      performedAt: event.performedAt.toISOString(),
      compoundBatch: event.compoundBatch,
      method: event.method,
      resinPhase: event.resinPhase,
      notes: event.notes,
      photoUrls: event.photoUrls,
    })),
  });
});
