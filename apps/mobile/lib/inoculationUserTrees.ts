/**
 * Inoculation AI tree list for regular USER accounts — sourced from scan history,
 * not plantation plots or investment trees.
 */

import { isUrgent, type InoculationTreeProfile } from "../constants/inoculationAI";
import { parseScanResult } from "./scanCompare";
import {
  isAquilariaScanResult,
  scanToInoculationProfile,
} from "./inoculationFromScan";
import { fetchMyScans, resolvePlantDoctorPhotoUrl } from "./plantDoctorApi";
import {
  formatRelativeScanTime,
  loadScanHistory,
  mergeServerScans,
  type ScanHistoryEntry,
} from "./scanHistory";

export const USER_SCAN_TREE_PREFIX = "scan-";

export function formatUserScanImageId(entry: ScanHistoryEntry): string {
  const seed = entry.serverScanId ?? entry.id;
  const compact = seed.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const suffix = compact.slice(-5).padStart(5, "0");
  return `#${suffix}`;
}

export function formatUserScanDisplayId(entry: ScanHistoryEntry): string {
  const species = entry.speciesName.trim() || "Unknown tree";
  return `${species} · ${formatUserScanImageId(entry)}`;
}

export function getUserScanTreeId(entry: ScanHistoryEntry): string {
  return `${USER_SCAN_TREE_PREFIX}${entry.id}`;
}

function scanEntryKey(entry: ScanHistoryEntry): string {
  return entry.treeTag ?? entry.treeId ?? entry.id;
}

function plotLabelForScan(entry: ScanHistoryEntry): string {
  const source = entry.source === "server" ? "Uploaded scan" : "Recent scan";
  if (entry.treeTag) {
    return `${source} · tag ${entry.treeTag}`;
  }
  return `${source} · ${formatRelativeScanTime(entry.scannedAt)}`;
}

function resolveEntryPhotoUri(entry: ScanHistoryEntry): string | undefined {
  return resolvePlantDoctorPhotoUrl(entry.photoUri);
}

function resolveEntryBarkPhotoUri(entry: ScanHistoryEntry): string | undefined {
  return resolvePlantDoctorPhotoUrl(entry.barkPhotoUri);
}

export function scanEntryToInoculationProfile(
  entry: ScanHistoryEntry,
): InoculationTreeProfile | null {
  const result = parseScanResult(entry);
  if (!result || !isAquilariaScanResult(result)) return null;

  const base = scanToInoculationProfile(result);
  return {
    ...base,
    treeId: getUserScanTreeId(entry),
    displayId: formatUserScanDisplayId(entry),
    speciesName: entry.speciesName,
    scanImageId: formatUserScanImageId(entry),
    scanPhotoUri: resolveEntryPhotoUri(entry),
    barkPhotoUri: resolveEntryBarkPhotoUri(entry),
    scanEntryId: entry.id,
    scanTreeTag: entry.treeTag,
    plot: plotLabelForScan(entry),
  };
}

export function getUserInoculationTrees(
  entries: ScanHistoryEntry[],
): InoculationTreeProfile[] {
  const sorted = [...entries].sort(
    (a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime(),
  );
  const seen = new Set<string>();
  const trees: InoculationTreeProfile[] = [];

  for (const entry of sorted) {
    const key = scanEntryKey(entry);
    if (seen.has(key)) continue;

    const profile = scanEntryToInoculationProfile(entry);
    if (!profile) continue;

    seen.add(key);
    trees.push(profile);
  }

  return trees.sort((a, b) => a.daysTil - b.daysTil);
}

export function searchUserInoculationTrees(
  entries: ScanHistoryEntry[],
  query: string,
): InoculationTreeProfile[] {
  const q = query.trim().toLowerCase();
  const trees = getUserInoculationTrees(entries);
  if (!q) return trees;

  return trees.filter(
    (tree) =>
      tree.treeId.toLowerCase().includes(q) ||
      tree.displayId?.toLowerCase().includes(q) ||
      tree.speciesName?.toLowerCase().includes(q) ||
      tree.scanImageId?.toLowerCase().includes(q) ||
      tree.plot.toLowerCase().includes(q) ||
      tree.phase.toLowerCase().includes(q),
  );
}

export function getUserInoculationTreeById(
  entries: ScanHistoryEntry[],
  treeId: string,
): InoculationTreeProfile | undefined {
  const normalized = treeId.trim().toLowerCase();
  return getUserInoculationTrees(entries).find(
    (tree) => tree.treeId.toLowerCase() === normalized,
  );
}

export function getUserInoculationUrgentCount(entries: ScanHistoryEntry[]): number {
  return getUserInoculationTrees(entries).filter((tree) => isUrgent(tree)).length;
}

export async function loadMergedScanHistory(
  accessToken?: string | null,
): Promise<ScanHistoryEntry[]> {
  const local = await loadScanHistory();
  if (!accessToken) return local;

  const server = await fetchMyScans();
  if (server.length === 0) return local;
  return mergeServerScans(server);
}

export function isUserScanTreeId(treeId: string): boolean {
  return treeId.toLowerCase().startsWith(USER_SCAN_TREE_PREFIX);
}

export function scanTreeTagForRescan(tree: InoculationTreeProfile): string | undefined {
  return tree.scanTreeTag;
}

export function getInoculationTreeLabel(tree: InoculationTreeProfile): string {
  return tree.displayId ?? tree.treeId;
}
