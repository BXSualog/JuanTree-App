import * as SecureStore from "expo-secure-store";
import type { FieldObservations } from "./fieldObservations";

const QUEUE_KEY = "aquillarai_offline_scans";

export interface QueuedPlantDoctorScan {
  id: string;
  foliageUri: string;
  barkUri?: string;
  treeId?: string;
  treeTag?: string;
  fieldObservations?: FieldObservations;
  queuedAt: string;
  lastError?: string;
}

async function readQueue(): Promise<QueuedPlantDoctorScan[]> {
  const raw = await SecureStore.getItemAsync(QUEUE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as QueuedPlantDoctorScan[];
  } catch {
    return [];
  }
}

async function writeQueue(items: QueuedPlantDoctorScan[]): Promise<void> {
  await SecureStore.setItemAsync(QUEUE_KEY, JSON.stringify(items));
}

export async function getOfflineScanQueue(): Promise<QueuedPlantDoctorScan[]> {
  return readQueue();
}

export async function enqueueOfflineScan(
  scan: Omit<QueuedPlantDoctorScan, "id" | "queuedAt">,
): Promise<QueuedPlantDoctorScan> {
  const queue = await readQueue();
  const entry: QueuedPlantDoctorScan = {
    ...scan,
    id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    queuedAt: new Date().toISOString(),
  };
  queue.unshift(entry);
  await writeQueue(queue);
  return entry;
}

export async function removeOfflineScan(id: string): Promise<void> {
  const queue = await readQueue();
  await writeQueue(queue.filter((item) => item.id !== id));
}

export async function markOfflineScanError(id: string, error: string): Promise<void> {
  const queue = await readQueue();
  await writeQueue(
    queue.map((item) => (item.id === id ? { ...item, lastError: error } : item)),
  );
}

export async function getOfflineScanQueueCount(): Promise<number> {
  const queue = await readQueue();
  return queue.length;
}
