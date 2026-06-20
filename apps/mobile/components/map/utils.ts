import { colors } from "../../constants/theme";
import type { PlotMapArea, TreeHealthStatus, TreeMapPin } from "./types";

export function getPlotFillColor(healthy: number, monitoring: number, atRisk: number): string {
  if (atRisk > 0) return colors.atRisk;
  if (monitoring > 0) return colors.monitoring;
  return colors.primaryLight;
}

export function buildPlotAreas(
  plots: Array<{
    id: string;
    name: string;
    hectares: number;
    species: string | null;
    centerLat: number;
    centerLng: number;
    boundaryGeojson: unknown;
    treeCount: number;
    healthyCount: number;
    monitoringCount: number;
    atRiskCount: number;
  }>,
): PlotMapArea[] {
  return plots.map((plot) => ({
    ...plot,
    fillColor: getPlotFillColor(plot.healthyCount, plot.monitoringCount, plot.atRiskCount),
  }));
}

export function geoJsonToLeafletPositions(boundaryGeojson: unknown): [number, number][] | null {
  if (!boundaryGeojson || typeof boundaryGeojson !== "object") return null;
  const geojson = boundaryGeojson as { type?: string; coordinates?: number[][][] };
  if (geojson.type !== "Polygon" || !geojson.coordinates?.[0]) return null;
  return geojson.coordinates[0].map(([lng, lat]) => [lat, lng]);
}

export function getStatusColor(status: TreeHealthStatus): string {
  switch (status) {
    case "HEALTHY":
      return colors.healthy;
    case "MONITORING":
      return colors.monitoring;
    case "AT_RISK":
      return colors.atRisk;
    default:
      return colors.dead;
  }
}

export function getMapCenter(trees: TreeMapPin[], fallback?: { lat: number; lng: number }) {
  if (trees.length === 0) {
    return fallback ?? { lat: 14.2691, lng: 121.4113 };
  }

  const lat = trees.reduce((sum, tree) => sum + tree.lat, 0) / trees.length;
  const lng = trees.reduce((sum, tree) => sum + tree.lng, 0) / trees.length;
  return { lat, lng };
}

export function serializeTreesForLeaflet(trees: TreeMapPin[]) {
  return trees.map((tree) => ({
    ...tree,
    color: getStatusColor(tree.status),
  }));
}
