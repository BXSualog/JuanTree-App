/** GeoJSON Polygon rings use [lng, lat] order. */

export type LatLng = { lat: number; lng: number };

function extractOuterRing(boundaryGeojson: unknown): LatLng[] | null {
  if (!boundaryGeojson || typeof boundaryGeojson !== "object") return null;
  const geojson = boundaryGeojson as { type?: string; coordinates?: number[][][] };
  if (geojson.type !== "Polygon" || !geojson.coordinates?.[0]?.length) return null;
  return geojson.coordinates[0].map(([lng, lat]) => ({ lat, lng }));
}

/**
 * Ray-casting point-in-polygon. Returns null when no usable boundary is available
 * (caller decides whether to allow or skip the check).
 */
export function pointInPolygon(point: LatLng, ring: LatLng[]): boolean {
  if (ring.length < 3) return false;

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].lng;
    const yi = ring[i].lat;
    const xj = ring[j].lng;
    const yj = ring[j].lat;

    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointInPlotBoundary(
  point: LatLng,
  boundaryGeojson: unknown,
): boolean | null {
  const ring = extractOuterRing(boundaryGeojson);
  if (!ring) return null;
  return pointInPolygon(point, ring);
}
