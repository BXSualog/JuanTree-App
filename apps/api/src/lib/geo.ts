/** GeoJSON Polygon rings use [lng, lat] order. */

export type LatLng = { lat: number; lng: number };

function extractOuterRing(boundaryGeojson: unknown): LatLng[] | null {
  if (!boundaryGeojson || typeof boundaryGeojson !== "object") return null;
  const geojson = boundaryGeojson as { type?: string; coordinates?: number[][][] };
  if (geojson.type !== "Polygon" || !geojson.coordinates?.[0]?.length) return null;
  return geojson.coordinates[0].map(([lng, lat]) => ({ lat, lng }));
}

/** Ray-casting point-in-polygon. */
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

/**
 * Returns false when a boundary exists and the point is outside it.
 * Returns true when inside, or when no boundary is configured (skip check).
 */
export function isInsidePlotBoundary(
  point: LatLng,
  boundaryGeojson: unknown,
): boolean {
  const ring = extractOuterRing(boundaryGeojson);
  if (!ring) return true;
  return pointInPolygon(point, ring);
}
