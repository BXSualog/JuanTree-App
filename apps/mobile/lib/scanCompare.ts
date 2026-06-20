import type { TreeScanResult } from "./ai";
import { formatRelativeScanTime, type ScanHistoryEntry } from "./scanHistory";

export interface ScanComparison {
  previousEntry: ScanHistoryEntry;
  previousResult: TreeScanResult;
  healthDelta: number;
  previousLabel: string;
  newDiseaseNames: string[];
  clearedDiseaseNames: string[];
}

export function findPreviousScan(
  entries: ScanHistoryEntry[],
  current: Pick<ScanHistoryEntry, "id" | "scannedAt" | "treeId" | "treeTag">,
): ScanHistoryEntry | null {
  const currentTime = new Date(current.scannedAt).getTime();
  const candidates = entries
    .filter((e) => e.id !== current.id)
    .filter((e) => {
      if (current.treeId && e.treeId === current.treeId) return true;
      if (current.treeTag && e.treeTag?.toLowerCase() === current.treeTag.toLowerCase()) return true;
      return !current.treeId && !current.treeTag;
    })
    .filter((e) => new Date(e.scannedAt).getTime() < currentTime)
    .sort((a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime());

  return candidates[0] ?? null;
}

export function parseScanResult(entry: ScanHistoryEntry): TreeScanResult | null {
  try {
    return JSON.parse(entry.resultJson) as TreeScanResult;
  } catch {
    return null;
  }
}

export function buildScanComparison(
  current: TreeScanResult,
  previousEntry: ScanHistoryEntry,
): ScanComparison | null {
  const previousResult = parseScanResult(previousEntry);
  if (!previousResult) return null;

  const currentKeys = new Set(current.diseases.map((d) => d.key));
  const previousKeys = new Set(previousResult.diseases.map((d) => d.key));

  return {
    previousEntry,
    previousResult,
    healthDelta: current.health.score - previousResult.health.score,
    previousLabel: formatRelativeScanTime(previousEntry.scannedAt),
    newDiseaseNames: current.diseases
      .filter((d) => !previousKeys.has(d.key))
      .map((d) => d.name),
    clearedDiseaseNames: previousResult.diseases
      .filter((d) => !currentKeys.has(d.key))
      .map((d) => d.name),
  };
}
