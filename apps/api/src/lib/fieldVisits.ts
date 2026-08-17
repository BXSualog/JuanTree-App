import type { TreeStatus } from "@prisma/client";
import { getTreeStatusLabel, type CreateFieldVisitInput } from "@aquillarai/shared";
import { prisma } from "./prisma";
import { notifyPlotInvestors } from "./notifications";
import { recordTreeEvent } from "./treeEvents";
import { saveVisitPhotos } from "./visitPhotos";

export function mapHealthScoreToStatus(score: number): TreeStatus {
  if (score >= 4) return "HEALTHY";
  if (score >= 3) return "MONITORING";
  return "AT_RISK";
}

export async function applyTreeMetricsUpdate(
  treeId: string,
  stewardId: string,
  visitId: string,
  data: {
    heightM?: number;
    diameterCm?: number;
    canopySizeM?: number;
    soilMoistureLevel?: number;
    treeStatus?: TreeStatus;
    healthScore?: number;
  },
) {
  const existingTree = await prisma.tree.findUnique({
    where: { id: treeId },
    select: { status: true, plotId: true, tagCode: true },
  });
  if (!existingTree) return;

  const treeUpdate: {
    lastMeasuredAt: Date;
    updatedByStewardId: string;
    heightM?: number;
    diameterCm?: number;
    canopySizeM?: number;
    soilMoistureLevel?: number;
    status?: TreeStatus;
  } = {
    lastMeasuredAt: new Date(),
    updatedByStewardId: stewardId,
  };

  if (data.heightM != null) treeUpdate.heightM = data.heightM;
  if (data.diameterCm != null) treeUpdate.diameterCm = data.diameterCm;
  if (data.canopySizeM != null) treeUpdate.canopySizeM = data.canopySizeM;
  if (data.soilMoistureLevel != null) treeUpdate.soilMoistureLevel = data.soilMoistureLevel;

  let nextStatus = existingTree.status;
  if (data.treeStatus != null) {
    nextStatus = data.treeStatus;
    treeUpdate.status = data.treeStatus;
  } else if (data.healthScore != null) {
    nextStatus = mapHealthScoreToStatus(data.healthScore);
    treeUpdate.status = nextStatus;
  }

  await prisma.tree.update({ where: { id: treeId }, data: treeUpdate });

  if (
    data.heightM != null ||
    data.diameterCm != null ||
    data.soilMoistureLevel != null ||
    data.healthScore != null
  ) {
    await prisma.treeMetricHistory.create({
      data: {
        treeId,
        visitId,
        recordedAt: new Date(),
        heightM: data.heightM ?? null,
        diameterCm: data.diameterCm ?? null,
        soilMoistureLevel: data.soilMoistureLevel ?? null,
        healthScore: data.healthScore ?? null,
      },
    });

    await recordTreeEvent({
      treeId,
      plotId: existingTree.plotId,
      actorId: stewardId,
      eventType: "MEASURED",
      payload: {
        visitId,
        heightM: data.heightM ?? null,
        diameterCm: data.diameterCm ?? null,
        healthScore: data.healthScore ?? null,
      },
    });
  }

  if (
    (nextStatus === "AT_RISK" || nextStatus === "DEAD") &&
    existingTree.status !== nextStatus
  ) {
    await recordTreeEvent({
      treeId,
      plotId: existingTree.plotId,
      actorId: stewardId,
      eventType: "HEALTH_UPDATE",
      payload: { previousStatus: existingTree.status, status: nextStatus, visitId },
    });
    await notifyPlotInvestors(existingTree.plotId, "TREE_AT_RISK", {
      title: `Tree ${existingTree.tagCode} needs attention`,
      body: `Status changed to ${getTreeStatusLabel(nextStatus).toLowerCase()}.`,
      plotId: existingTree.plotId,
      treeId,
      visitId,
    });
  }
}

export async function createFieldVisitForSteward(
  stewardId: string,
  stewardName: string,
  data: CreateFieldVisitInput,
) {
  if (data.clientVisitId) {
    const existing = await prisma.fieldVisit.findUnique({
      where: { clientVisitId: data.clientVisitId },
      include: {
        photos: { select: { storageUrl: true } },
      },
    });
    if (existing) {
      return {
        visit: existing,
        photoUrls: existing.photos.map((photo) => photo.storageUrl),
        deduplicated: true,
      };
    }
  }

  const visitedAt = data.visitedAt ? new Date(data.visitedAt) : new Date();
  const visit = await prisma.fieldVisit.create({
    data: {
      stewardId,
      plotId: data.plotId,
      treeId: data.treeId ?? null,
      clientVisitId: data.clientVisitId ?? null,
      visitedAt,
      lat: data.lat,
      lng: data.lng,
      accuracyM: data.accuracyM ?? null,
      notes: data.notes?.trim() || null,
      healthScore: data.healthScore ?? null,
      syncStatus: "SYNCED",
    },
  });

  if (data.treeId) {
    await applyTreeMetricsUpdate(data.treeId, stewardId, visit.id, {
      heightM: data.heightM,
      diameterCm: data.diameterCm,
      canopySizeM: data.canopySizeM,
      soilMoistureLevel: data.soilMoistureLevel,
      treeStatus: data.treeStatus,
      healthScore: data.healthScore,
    });

    const tree = await prisma.tree.findUnique({
      where: { id: data.treeId },
      select: { tagCode: true, plotId: true },
    });
    if (tree) {
      await recordTreeEvent({
        treeId: data.treeId,
        plotId: tree.plotId,
        actorId: stewardId,
        eventType: "FIELD_VISIT",
        payload: { visitId: visit.id, notes: data.notes ?? null },
        occurredAt: visitedAt,
      });
    }
  }

  let photoUrls: string[] = [];
  if (data.photoDataUrls?.length) {
    const saved = await saveVisitPhotos(visit.id, data.photoDataUrls);
    await prisma.visitPhoto.createMany({
      data: saved.map((photo) => ({
        visitId: visit.id,
        storageUrl: photo.storageUrl,
        capturedAt: photo.capturedAt,
      })),
    });
    photoUrls = saved.map((photo) => photo.storageUrl);
  }

  const plot = await prisma.treePlot.findUnique({
    where: { id: data.plotId },
    select: { name: true },
  });

  await notifyPlotInvestors(data.plotId, "FIELD_VISIT", {
    title: data.treeId ? `${stewardName} updated a tree` : `${stewardName} visited ${plot?.name ?? "your plot"}`,
    body: data.notes?.trim() || `New field activity in ${plot?.name ?? "your plot"}.`,
    plotId: data.plotId,
    treeId: data.treeId,
    visitId: visit.id,
  });

  return { visit, photoUrls, deduplicated: false };
}
