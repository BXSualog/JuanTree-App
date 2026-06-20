import { loadSession } from "./session";
import { uriToDataUrl } from "./photoUtils";
import type { TreeScanResult } from "./ai";
import type { ScanHistoryEntry } from "./scanHistory";

const API_PORT = 3001;

function getApiUrl(): string {
  const Constants = require("expo-constants").default;
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(":")[0];
  const devUrl =
    host && host !== "localhost" && host !== "127.0.0.1"
      ? `http://${host}:${API_PORT}`
      : `http://localhost:${API_PORT}`;
  return (
    (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
    process.env.EXPO_PUBLIC_API_URL ??
    devUrl
  );
}

export function resolvePlantDoctorPhotoUrl(
  path?: string | null,
): string | undefined {
  if (!path) return undefined;
  if (
    path.startsWith("file://") ||
    path.startsWith("content://") ||
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  return `${getApiUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface ServerScanRecord {
  id: string;
  foliagePhotoUrl?: string;
  barkPhotoUrl?: string | null;
  speciesCommon: string;
  speciesScientific: string;
  speciesConfidence: number;
  speciesUncertain: boolean;
  healthScore: number;
  healthStatus: string;
  diseases: unknown;
  resultJson?: unknown;
  treeId?: string | null;
  treeTag?: string | null;
  createdAt: string;
}

export interface PersistScanOptions {
  barkUri?: string;
  treeId?: string;
  treeTag?: string;
}

/** Persist Dr Juan scan to API for admin labeling / retrain loop. Fails silently when offline. */
export async function persistScanToServer(
  foliageUri: string,
  result: TreeScanResult,
  options?: PersistScanOptions,
): Promise<string | undefined> {
  try {
    const session = await loadSession();
    if (!session?.accessToken) return undefined;

    const foliageImageDataUrl = await uriToDataUrl(foliageUri);
    if (!foliageImageDataUrl) return undefined;
    const barkImageDataUrl = options?.barkUri
      ? await uriToDataUrl(options.barkUri)
      : undefined;

    const response = await fetch(`${getApiUrl()}/plant-doctor/scans`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.accessToken}`,
      },
      body: JSON.stringify({
        foliageImageDataUrl,
        barkImageDataUrl,
        result,
        treeId: options?.treeId,
        treeTag: options?.treeTag,
      }),
    });

    if (!response.ok) return undefined;
    const data = (await response.json()) as { scan?: { id?: string } };
    return data.scan?.id;
  } catch {
    return undefined;
  }
}

/** Fetch user's scan history from server (last 20). Returns empty when offline/unauthenticated. */
export async function fetchMyScans(treeId?: string): Promise<ScanHistoryEntry[]> {
  try {
    const session = await loadSession();
    if (!session?.accessToken) return [];

    const query = treeId ? `?treeId=${encodeURIComponent(treeId)}` : "";
    const response = await fetch(`${getApiUrl()}/plant-doctor/scans/me${query}`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${session.accessToken}`,
      },
    });

    if (!response.ok) return [];
    const data = (await response.json()) as { scans?: ServerScanRecord[] };
    return (data.scans ?? []).map(serverScanToHistoryEntry);
  } catch {
    return [];
  }
}

function serverScanToHistoryEntry(scan: ServerScanRecord): ScanHistoryEntry {
  let result: TreeScanResult | null = null;
  if (scan.resultJson && typeof scan.resultJson === "object") {
    result = scan.resultJson as TreeScanResult;
  }

  const diseases = Array.isArray(scan.diseases) ? scan.diseases : [];

  return {
    id: `server-${scan.id}`,
    serverScanId: scan.id,
    scannedAt: scan.createdAt,
    speciesName: scan.speciesCommon,
    healthStatus: scan.healthStatus as ScanHistoryEntry["healthStatus"],
    healthScore: scan.healthScore,
    diseaseCount: diseases.length,
    resultJson: result ? JSON.stringify(result) : JSON.stringify({
      species: {
        common: scan.speciesCommon,
        scientific: scan.speciesScientific,
        confidence: scan.speciesConfidence,
        uncertain: scan.speciesUncertain,
      },
      health: { score: scan.healthScore, status: scan.healthStatus, summary: "" },
      diseases,
    }),
    photoUri: resolvePlantDoctorPhotoUrl(scan.foliagePhotoUrl),
    barkPhotoUri: resolvePlantDoctorPhotoUrl(scan.barkPhotoUrl),
    treeId: scan.treeId ?? undefined,
    treeTag: scan.treeTag ?? undefined,
    source: "server",
  };
}
