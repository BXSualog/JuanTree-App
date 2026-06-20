import { prisma } from "./prisma";

/** Latest visit photo URL per tree (most recent capturedAt). */
export async function getLatestTreePhotoMap(treeIds: string[]) {
  if (treeIds.length === 0) return new Map<string, string>();

  const photos = await prisma.visitPhoto.findMany({
    where: {
      visit: { treeId: { in: treeIds } },
    },
    include: {
      visit: { select: { treeId: true } },
    },
    orderBy: { capturedAt: "desc" },
  });

  const map = new Map<string, string>();
  for (const photo of photos) {
    const treeId = photo.visit.treeId;
    if (!treeId || map.has(treeId)) continue;
    map.set(treeId, photo.storageUrl);
  }
  return map;
}
