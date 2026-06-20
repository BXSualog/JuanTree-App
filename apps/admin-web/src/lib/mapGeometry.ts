export type LatLng = { lat: number; lng: number };

export function geoJsonToPositions(boundaryGeojson: unknown): [number, number][] | null {
  if (!boundaryGeojson || typeof boundaryGeojson !== "object") return null;
  const geojson = boundaryGeojson as { type?: string; coordinates?: number[][][] };
  if (geojson.type !== "Polygon" || !geojson.coordinates?.[0]) return null;
  return geojson.coordinates[0].map(([lng, lat]) => [lat, lng]);
}

function cross2d(O: LatLng, A: LatLng, B: LatLng) {
  return (A.lng - O.lng) * (B.lat - O.lat) - (A.lat - O.lat) * (B.lng - O.lng);
}

export function convexHull(pts: LatLng[]): LatLng[] {
  const n = pts.length;
  if (n <= 2) return pts.slice();
  let start = 0;
  for (let i = 1; i < n; i++) {
    if (pts[i].lng < pts[start].lng || (pts[i].lng === pts[start].lng && pts[i].lat < pts[start].lat)) {
      start = i;
    }
  }
  const hull: LatLng[] = [];
  let current = start;
  let safety = 0;
  do {
    hull.push(pts[current]);
    let next = (current + 1) % n;
    for (let j = 0; j < n; j++) {
      if (cross2d(pts[current], pts[next], pts[j]) < 0) next = j;
    }
    current = next;
    safety++;
  } while (current !== start && safety <= n + 2);
  return hull;
}

export function treeStatusColor(status: string) {
  if (status === "HEALTHY") return "#52B788";
  if (status === "MONITORING") return "#F4A261";
  return "#E63946";
}
