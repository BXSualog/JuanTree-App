import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { colors } from "../constants/theme";
import type { ScanHealthStatus, TreeScanResult } from "./ai";

const STORAGE_KEY = "jt_scan_history";
const MAX_LOCAL_ENTRIES = 50;
const isWeb = Platform.OS === "web";

export interface ScanHistoryEntry {
  id: string;
  scannedAt: string;
  speciesName: string;
  healthStatus: ScanHealthStatus;
  healthScore: number;
  diseaseCount: number;
  resultJson: string;
  photoUri?: string;
  barkPhotoUri?: string;
  treeId?: string;
  treeTag?: string;
  serverScanId?: string;
  source?: "local" | "server";
}

export interface SaveScanOptions {
  treeId?: string;
  treeTag?: string;
  serverScanId?: string;
  photoUri?: string;
  barkPhotoUri?: string;
}

function getWebHistory(): ScanHistoryEntry[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as ScanHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setWebHistory(entries: ScanHistoryEntry[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function getNativeHistoryFile(): File {
  const dir = new Directory(Paths.document, "plant-doctor");
  if (!dir.exists) {
    dir.create();
  }
  return new File(dir, "scan-history.json");
}

async function getNativeHistory(): Promise<ScanHistoryEntry[]> {
  const file = getNativeHistoryFile();
  if (!file.exists) return [];
  try {
    const raw = await file.text();
    const parsed = JSON.parse(raw) as ScanHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function setNativeHistory(entries: ScanHistoryEntry[]): Promise<void> {
  const file = getNativeHistoryFile();
  await file.write(JSON.stringify(entries));
}

export async function loadScanHistory(): Promise<ScanHistoryEntry[]> {
  if (isWeb) return getWebHistory();
  return getNativeHistory();
}

export async function saveScanToHistory(
  result: TreeScanResult,
  options?: SaveScanOptions,
): Promise<ScanHistoryEntry> {
  const entry: ScanHistoryEntry = {
    id: `${Date.now()}`,
    scannedAt: new Date().toISOString(),
    speciesName: result.species.common,
    healthStatus: result.health.status,
    healthScore: result.health.score,
    diseaseCount: result.diseases.length,
    resultJson: JSON.stringify(result),
    photoUri: options?.photoUri,
    barkPhotoUri: options?.barkPhotoUri,
    treeId: options?.treeId,
    treeTag: options?.treeTag,
    serverScanId: options?.serverScanId,
    source: "local",
  };

  const existing = await loadScanHistory();
  const next = [entry, ...existing.filter((e) => e.id !== entry.id)].slice(0, MAX_LOCAL_ENTRIES);

  if (isWeb) {
    setWebHistory(next);
  } else {
    await setNativeHistory(next);
  }

  return entry;
}

export async function deleteScanFromHistory(id: string): Promise<void> {
  const existing = await loadScanHistory();
  const next = existing.filter((e) => e.id !== id);
  if (isWeb) {
    setWebHistory(next);
  } else {
    await setNativeHistory(next);
  }
}

export async function mergeServerScans(
  serverEntries: ScanHistoryEntry[],
): Promise<ScanHistoryEntry[]> {
  const local = await loadScanHistory();
  const byServerId = new Map(
    serverEntries
      .filter((entry) => entry.serverScanId)
      .map((entry) => [entry.serverScanId!, entry]),
  );

  const merged = local.map((entry) => {
    if (!entry.serverScanId) return entry;
    const server = byServerId.get(entry.serverScanId);
    if (!server) return entry;
    return {
      ...entry,
      photoUri: entry.photoUri ?? server.photoUri,
      barkPhotoUri: entry.barkPhotoUri ?? server.barkPhotoUri,
    };
  });
  const byServerIdLocal = new Set(merged.map((e) => e.serverScanId).filter(Boolean));

  for (const server of serverEntries) {
    if (server.serverScanId && byServerIdLocal.has(server.serverScanId)) continue;
    merged.push(server);
  }

  merged.sort(
    (a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime(),
  );

  const next = merged.slice(0, MAX_LOCAL_ENTRIES);
  if (isWeb) {
    setWebHistory(next);
  } else {
    await setNativeHistory(next);
  }
  return next;
}

export function getScansForTree(
  entries: ScanHistoryEntry[],
  treeId?: string,
  treeTag?: string,
): ScanHistoryEntry[] {
  if (!treeId && !treeTag) return entries;
  return entries.filter(
    (e) =>
      (treeId && e.treeId === treeId) ||
      (treeTag && e.treeTag?.toLowerCase() === treeTag.toLowerCase()),
  );
}

export function formatRelativeScanTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export const HEALTH_CHIP: Record<
  ScanHealthStatus,
  { label: string; color: string; bg: string }
> = {
  healthy: { label: "Healthy", color: colors.healthy, bg: "#E6F7EF" },
  monitoring: { label: "Due Care", color: colors.monitoring, bg: "#FEF9E7" },
  at_risk: { label: "Intensive Care", color: colors.atRisk, bg: "#FDECEA" },
};
