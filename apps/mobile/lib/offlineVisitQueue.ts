import * as SecureStore from "expo-secure-store";

const QUEUE_KEY = "aquillarai_offline_visits";

export interface QueuedFieldVisit {
  id: string;
  plotId: string;
  treeId?: string;
  lat: number;
  lng: number;
  accuracyM?: number;
  notes?: string;
  healthScore?: number;
  heightM?: number;
  diameterCm?: number;
  canopySizeM?: number;
  soilMoistureLevel?: number;
  treeStatus?: string;
  photoDataUrls?: string[];
  queuedAt: string;
  lastError?: string;
}

async function readQueue(): Promise<QueuedFieldVisit[]> {
  const raw = await SecureStore.getItemAsync(QUEUE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as QueuedFieldVisit[];
  } catch {
    return [];
  }
}

async function writeQueue(items: QueuedFieldVisit[]) {
  await SecureStore.setItemAsync(QUEUE_KEY, JSON.stringify(items));
}

export async function getOfflineVisitQueue(): Promise<QueuedFieldVisit[]> {
  return readQueue();
}

export async function enqueueOfflineVisit(
  visit: Omit<QueuedFieldVisit, "id" | "queuedAt">,
): Promise<QueuedFieldVisit> {
  const queue = await readQueue();
  const entry: QueuedFieldVisit = {
    ...visit,
    id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    queuedAt: new Date().toISOString(),
  };
  queue.unshift(entry);
  await writeQueue(queue);
  return entry;
}

export async function removeOfflineVisit(id: string) {
  const queue = await readQueue();
  await writeQueue(queue.filter((item) => item.id !== id));
}

export async function markOfflineVisitError(id: string, error: string) {
  const queue = await readQueue();
  await writeQueue(
    queue.map((item) => (item.id === id ? { ...item, lastError: error } : item)),
  );
}

export async function getOfflineQueueCount(): Promise<number> {
  const queue = await readQueue();
  return queue.length;
}

export async function getLastSyncedAt(): Promise<string | null> {
  return SecureStore.getItemAsync("aquillarai_last_sync_at");
}

export async function setLastSyncedAt(iso: string) {
  await SecureStore.setItemAsync("aquillarai_last_sync_at", iso);
}
