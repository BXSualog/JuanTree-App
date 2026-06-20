import type { Tree, TreePlot, User } from "@prisma/client";

export function serializeTree(tree: Tree & { plot: Pick<TreePlot, "name"> }) {
  const ageYears = tree.ageYears != null ? Number(tree.ageYears) : null;
  const ageMonths =
    ageYears != null
      ? Math.round(ageYears * 12)
      : tree.plantedAt
        ? Math.max(
            0,
            Math.floor((Date.now() - tree.plantedAt.getTime()) / (30.44 * 24 * 60 * 60 * 1000)),
          )
        : null;

  return {
    id: tree.id,
    tag: tree.tagCode,
    species: tree.species,
    plot: tree.plot.name,
    plotId: tree.plotId,
    height: tree.heightM != null ? `${Number(tree.heightM).toFixed(1)}m` : null,
    diameter: tree.diameterCm != null ? `${Number(tree.diameterCm).toFixed(0)} cm` : null,
    ageMonths,
    soilMoisture: tree.soilMoistureLevel,
    status: tree.status,
    lat: Number(tree.lat),
    lng: Number(tree.lng),
    plantedAt: tree.plantedAt?.toISOString() ?? null,
  };
}

export function serializeMapPlot(plot: TreePlot) {
  return {
    id: plot.id,
    name: plot.name,
    centerLat: Number(plot.centerLat),
    centerLng: Number(plot.centerLng),
    boundaryGeojson: plot.boundaryGeojson,
  };
}

export function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

export function stewardDisplayName(user: Pick<User, "fullName">) {
  return user.fullName;
}
