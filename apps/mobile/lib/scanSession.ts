import { Directory, File, Paths } from "expo-file-system";

/** In-memory URI for the latest scan photo (survives navigation). */
let lastScanPhotoUri: string | null = null;

export function setLastScanPhotoUri(uri: string): void {
  lastScanPhotoUri = uri;
}

export function getLastScanPhotoUri(): string | null {
  return lastScanPhotoUri;
}

export function clearLastScanPhotoUri(): void {
  lastScanPhotoUri = null;
}

/**
 * Copy the captured/picked photo into app cache so it remains readable on the
 * result screen (camera temp files and content:// URIs are unreliable in Image).
 */
export async function persistScanPhoto(sourceUri: string): Promise<string> {
  const source = new File(sourceUri);
  if (!source.exists) {
    throw new Error("Scan photo file is missing.");
  }

  const scansDir = new Directory(Paths.cache, "scan-photos");
  if (!scansDir.exists) {
    scansDir.create();
  }

  const dest = new File(scansDir, `scan-${Date.now()}.jpg`);
  await source.copy(dest);

  if (!dest.exists) {
    throw new Error("Could not save scan photo.");
  }

  return dest.uri;
}

export function normalizePhotoUri(
  uri: string | string[] | undefined
): string | undefined {
  if (!uri) return undefined;

  let value = Array.isArray(uri) ? uri[0] : uri;
  if (!value) return undefined;

  try {
    value = decodeURIComponent(value);
  } catch {
    // keep raw value
  }

  if (
    value.startsWith("file://") ||
    value.startsWith("content://") ||
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:") ||
    value.startsWith("blob:")
  ) {
    return value;
  }

  return `file://${value}`;
}

/** Prefer session URI, then optional route param fallback. */
export function resolveScanPhotoUri(
  paramUri: string | string[] | undefined
): string | undefined {
  return getLastScanPhotoUri() ?? normalizePhotoUri(paramUri);
}
