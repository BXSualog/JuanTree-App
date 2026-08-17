import type { TreeStatus } from "@aquillarai/shared";
import { api, type CreateFieldVisitBody } from "./api";
import {
  getOfflineVisitQueue,
  markOfflineVisitError,
  removeOfflineVisit,
  setLastSyncedAt,
  type QueuedFieldVisit,
  enqueueOfflineVisit,
} from "./offlineVisitQueue";

const BATCH_SIZE = 25;

function toVisitPayload(item: QueuedFieldVisit): CreateFieldVisitBody {
  return {
    plotId: item.plotId,
    treeId: item.treeId,
    clientVisitId: item.id,
    visitedAt: item.queuedAt,
    lat: item.lat,
    lng: item.lng,
    accuracyM: item.accuracyM,
    notes: item.notes,
    healthScore: item.healthScore,
    heightM: item.heightM,
    diameterCm: item.diameterCm,
    canopySizeM: item.canopySizeM,
    soilMoistureLevel: item.soilMoistureLevel,
    treeStatus: item.treeStatus as TreeStatus | undefined,
    photoDataUrls: item.photoDataUrls,
  };
}

export async function syncOfflineVisits(accessToken: string): Promise<{ synced: number; failed: number }> {
  const queue = await getOfflineVisitQueue();
  if (queue.length === 0) {
    return { synced: 0, failed: 0 };
  }

  let synced = 0;
  let failed = 0;

  for (let offset = 0; offset < queue.length; offset += BATCH_SIZE) {
    const chunk = queue.slice(offset, offset + BATCH_SIZE);
    try {
      const response = await api.batchSyncFieldVisits(
        accessToken,
        chunk.map(toVisitPayload),
      );

      const succeededIds = new Set(
        response.results
          .map((result) => result.clientVisitId)
          .filter((id): id is string => Boolean(id)),
      );

      for (const item of chunk) {
        if (succeededIds.has(item.id)) {
          await removeOfflineVisit(item.id);
          synced += 1;
        } else {
          failed += 1;
          await markOfflineVisitError(item.id, "Batch sync rejected this visit");
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Batch sync failed";
      for (const item of chunk) {
        failed += 1;
        await markOfflineVisitError(item.id, message);
      }
    }
  }

  if (synced > 0) {
    await setLastSyncedAt(new Date().toISOString());
  }

  return { synced, failed };
}

export async function submitFieldVisitWithOfflineFallback(
  accessToken: string,
  body: CreateFieldVisitBody,
): Promise<{ offline: boolean; visitId?: string }> {
  try {
    const result = await api.createFieldVisit(accessToken, {
      ...body,
      clientVisitId: body.clientVisitId ?? `live-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    });
    await setLastSyncedAt(new Date().toISOString());
    return { offline: false, visitId: result.visit.id };
  } catch {
    await enqueueOfflineVisit(body);
    return { offline: true };
  }
}
