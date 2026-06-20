import type { TreeStatus } from "@juantreeph/shared";
import { api } from "./api";
import {
  enqueueOfflineVisit,
  getOfflineVisitQueue,
  markOfflineVisitError,
  removeOfflineVisit,
  setLastSyncedAt,
} from "./offlineVisitQueue";

export async function syncOfflineVisits(accessToken: string): Promise<{ synced: number; failed: number }> {
  const queue = await getOfflineVisitQueue();
  let synced = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      await api.createFieldVisit(accessToken, {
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
      });
      await removeOfflineVisit(item.id);
      synced += 1;
    } catch (error) {
      failed += 1;
      await markOfflineVisitError(
        item.id,
        error instanceof Error ? error.message : "Sync failed",
      );
    }
  }

  if (synced > 0) {
    await setLastSyncedAt(new Date().toISOString());
  }

  return { synced, failed };
}

export async function submitFieldVisitWithOfflineFallback(
  accessToken: string,
  body: Parameters<typeof api.createFieldVisit>[1],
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
