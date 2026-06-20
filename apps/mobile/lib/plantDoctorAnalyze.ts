import { analyzeTreeImage, type TreeScanResult } from "./ai";
import type { FieldObservations } from "./fieldObservations";
import { enqueueOfflineScan } from "./offlineScanQueue";
import { mergeFieldObservations } from "./fieldObservations";
import { persistScanToServer } from "./plantDoctorApi";
import { saveScanToHistory } from "./scanHistory";

export interface PlantDoctorAnalysisInput {
  foliageUri: string;
  barkUri?: string;
  treeId?: string;
  treeTag?: string;
  fieldObservations?: FieldObservations;
}

export type PlantDoctorAnalysisOutcome =
  | { ok: true; result: TreeScanResult; serverScanId?: string }
  | { ok: false; offline: true; message: string }
  | { ok: false; offline: false; error: unknown };

export async function runPlantDoctorAnalysis(
  input: PlantDoctorAnalysisInput,
): Promise<PlantDoctorAnalysisOutcome> {
  try {
    const raw = await analyzeTreeImage(input.foliageUri, { barkUri: input.barkUri });
    let result = raw;
    try {
      result = mergeFieldObservations(raw, input.fieldObservations);
    } catch {
      result = raw;
    }
    const serverId = await persistScanToServer(input.foliageUri, result, {
      barkUri: input.barkUri,
      treeId: input.treeId,
      treeTag: input.treeTag,
    });
    await saveScanToHistory(result, {
      treeId: input.treeId,
      treeTag: input.treeTag,
      serverScanId: serverId,
      photoUri: input.foliageUri,
      barkPhotoUri: input.barkUri,
    });
    return { ok: true, result, serverScanId: serverId };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed";
    const isNetwork =
      message.toLowerCase().includes("network") ||
      message.toLowerCase().includes("fetch") ||
      message.toLowerCase().includes("failed to connect") ||
      message.toLowerCase().includes("not reachable");

    if (isNetwork) {
      await enqueueOfflineScan({
        foliageUri: input.foliageUri,
        barkUri: input.barkUri,
        treeId: input.treeId,
        treeTag: input.treeTag,
        fieldObservations: input.fieldObservations,
      });
      return {
        ok: false,
        offline: true,
        message: "AI service unreachable — scan queued for sync when online.",
      };
    }

    return { ok: false, offline: false, error };
  }
}
