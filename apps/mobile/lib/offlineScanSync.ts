import { analyzeTreeImage } from "./ai";
import { mergeFieldObservations } from "./fieldObservations";
import {
  getOfflineScanQueue,
  markOfflineScanError,
  removeOfflineScan,
} from "./offlineScanQueue";
import { persistScanToServer } from "./plantDoctorApi";
import { saveScanToHistory } from "./scanHistory";

export async function syncOfflineScans(): Promise<{ synced: number; failed: number }> {
  const queue = await getOfflineScanQueue();
  let synced = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      const result = mergeFieldObservations(
        await analyzeTreeImage(item.foliageUri, { barkUri: item.barkUri }),
        item.fieldObservations,
      );
      const serverId = await persistScanToServer(item.foliageUri, result, {
        barkUri: item.barkUri,
        treeId: item.treeId,
        treeTag: item.treeTag,
      });
      await saveScanToHistory(result, {
        treeId: item.treeId,
        treeTag: item.treeTag,
        serverScanId: serverId,
        photoUri: item.foliageUri,
        barkPhotoUri: item.barkUri,
      });
      await removeOfflineScan(item.id);
      synced += 1;
    } catch (error) {
      failed += 1;
      await markOfflineScanError(
        item.id,
        error instanceof Error ? error.message : "Sync failed",
      );
    }
  }

  return { synced, failed };
}

