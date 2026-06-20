import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import L from "leaflet";
import { CircleMarker, MapContainer, Marker, Polygon, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { colors } from "../../constants/theme";
import type { PlotMapArea, TreeHealthStatus, TreeMapPin, TreeMapProps } from "./types";
import { geoJsonToLeafletPositions, getMapCenter, getStatusColor } from "./utils";

const PULSE_STYLE = `
  @keyframes treePulse {
    0%   { transform: scale(0.4); opacity: 0.9; }
    100% { transform: scale(3.2); opacity: 0; }
  }
  .pulse-wrap { width: 24px; height: 24px; position: relative; }
  .pulse-ring {
    width: 20px; height: 20px;
    border-radius: 50%;
    border: 2.5px solid var(--pc);
    position: absolute;
    top: 2px; left: 2px;
    transform-origin: center center;
    animation: treePulse 1.4s ease-out infinite;
    pointer-events: none;
  }
  .pulse-ring.d { animation-delay: 0.5s; }
`;

if (typeof document !== "undefined" && !document.getElementById("tree-pulse-style")) {
  const s = document.createElement("style");
  s.id = "tree-pulse-style";
  s.textContent = PULSE_STYLE;
  document.head.appendChild(s);
}

function PulseMarker({ lat, lng, color }: { lat: number; lng: number; color: string }) {
  const icon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `<div class="pulse-wrap"><div class="pulse-ring" style="--pc:${color}"></div><div class="pulse-ring d" style="--pc:${color}"></div></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    [color],
  );
  return <Marker position={[lat, lng]} icon={icon} interactive={false} zIndexOffset={1000} />;
}

function ZoomToSelection({
  target,
}: {
  target: { lat: number; lng: number; zoom: number } | null | undefined;
}) {
  const map = useMap();
  const prevTarget = useRef<typeof target>(null);

  useEffect(() => {
    if (!target) return;
    if (
      prevTarget.current?.lat === target.lat &&
      prevTarget.current?.lng === target.lng
    )
      return;
    prevTarget.current = target;
    map.flyTo([target.lat, target.lng], target.zoom, { animate: true, duration: 0.8 });
  }, [map, target]);

  return null;
}

function FitBounds({
  items,
  compact,
}: {
  items: Array<{ lat: number; lng: number }>;
  compact: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    if (items.length === 0) return;
    const bounds = L.latLngBounds(items.map((item) => [item.lat, item.lng]));
    const fit = () => {
      map.invalidateSize();
      map.fitBounds(bounds, {
        padding: compact ? [32, 32] : [48, 48],
        maxZoom: compact ? 16 : 17,
      });
    };
    // Run immediately and again after layout settles
    fit();
    const t = setTimeout(fit, 120);
    return () => clearTimeout(t);
  }, [map, items, compact]);

  return null;
}

// Convex hull — gift wrapping (lng = X, lat = Y)
function cross2d(
  O: { lat: number; lng: number },
  A: { lat: number; lng: number },
  B: { lat: number; lng: number },
) {
  return (A.lng - O.lng) * (B.lat - O.lat) - (A.lat - O.lat) * (B.lng - O.lng);
}

function convexHull(pts: Array<{ lat: number; lng: number }>) {
  const n = pts.length;
  if (n <= 2) return pts.slice();
  let start = 0;
  for (let i = 1; i < n; i++) {
    if (pts[i].lng < pts[start].lng || (pts[i].lng === pts[start].lng && pts[i].lat < pts[start].lat))
      start = i;
  }
  const hull: typeof pts = [];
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

function AreaOverlay({
  area,
  areaTrees,
  onSelect,
  compact,
}: {
  area: PlotMapArea;
  areaTrees: TreeMapPin[];
  onSelect?: TreeMapProps["onSelect"];
  compact: boolean;
}) {
  const handleClick = () => onSelect?.({ type: "area", area });
  const dotRadius = compact ? 5 : 7;

  if (areaTrees.length >= 3) {
    const hull = convexHull(areaTrees.map((t) => ({ lat: t.lat, lng: t.lng })));
    const hullSet = new Set(hull.map((p) => `${p.lat},${p.lng}`));
    const hullPositions: [number, number][] = hull.map((p) => [p.lat, p.lng]);
    const innerTrees = areaTrees.filter((t) => !hullSet.has(`${t.lat},${t.lng}`));

    return (
      <>
        <Polygon
          positions={hullPositions}
          pathOptions={{ color: "#1b4332", weight: 1.5, dashArray: "6 5", fillColor: area.fillColor, fillOpacity: 0.18 }}
          eventHandlers={{ click: handleClick }}
        />
        {hull.map((p, i) => (
          <CircleMarker
            key={`hull-${i}`}
            center={[p.lat, p.lng]}
            radius={dotRadius}
            pathOptions={{ color: "#ffffff", weight: 2, fillColor: area.fillColor, fillOpacity: 1 }}
            eventHandlers={{ click: handleClick }}
          />
        ))}
        {innerTrees.map((t, i) => (
          <CircleMarker
            key={`inner-${i}`}
            center={[t.lat, t.lng]}
            radius={dotRadius - 3}
            pathOptions={{ color: area.fillColor, weight: 1, fillColor: area.fillColor, fillOpacity: 0.65 }}
            eventHandlers={{ click: handleClick }}
          />
        ))}
      </>
    );
  }

  if (areaTrees.length === 2) {
    return (
      <>
        <Polygon
          positions={areaTrees.map((t): [number, number] => [t.lat, t.lng])}
          pathOptions={{ color: area.fillColor, weight: 2.5, dashArray: "6 5", fill: false }}
          eventHandlers={{ click: handleClick }}
        />
        {areaTrees.map((t, i) => (
          <CircleMarker
            key={i}
            center={[t.lat, t.lng]}
            radius={dotRadius}
            pathOptions={{ color: "#ffffff", weight: 2, fillColor: area.fillColor, fillOpacity: 1 }}
            eventHandlers={{ click: handleClick }}
          />
        ))}
      </>
    );
  }

  if (areaTrees.length === 1) {
    return (
      <CircleMarker
        center={[areaTrees[0].lat, areaTrees[0].lng]}
        radius={dotRadius + 3}
        pathOptions={{ color: "#ffffff", weight: 2.5, fillColor: area.fillColor, fillOpacity: 1 }}
        eventHandlers={{ click: handleClick }}
      />
    );
  }

  // No trees — use saved boundary polygon when available
  const boundaryPositions = geoJsonToLeafletPositions(area.boundaryGeojson);
  if (boundaryPositions && boundaryPositions.length >= 3) {
    return (
      <Polygon
        positions={boundaryPositions}
        pathOptions={{
          color: "#1b4332",
          weight: 1.5,
          dashArray: "6 5",
          fillColor: area.fillColor,
          fillOpacity: 0.22,
        }}
        eventHandlers={{ click: handleClick }}
      />
    );
  }

  return (
    <CircleMarker
      center={[area.centerLat, area.centerLng]}
      radius={14}
      pathOptions={{ color: "#1b4332", weight: 2, dashArray: "5 4", fillColor: area.fillColor, fillOpacity: 0.38 }}
      eventHandlers={{ click: handleClick }}
    />
  );
}

function MapPressHandler({
  enabled,
  onMapPress,
}: {
  enabled: boolean;
  onMapPress?: (coords: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click(e) {
      if (!enabled || !onMapPress) return;
      onMapPress({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export default function TreeMap({
  trees,
  areas = [],
  viewMode = "tree",
  onSelect,
  initialCenter,
  initialZoom = 15,
  compact = false,
  flyToTarget,
  selectedId,
  placementMode = false,
  placementPin = null,
  onMapPress,
}: TreeMapProps) {
  const [ready, setReady] = useState(false);
  const center = useMemo(() => initialCenter ?? getMapCenter(trees), [initialCenter, trees]);

  // Group trees by plotId for area convex-hull rendering
  const treesByPlot = useMemo(() => {
    const map = new Map<string, TreeMapPin[]>();
    for (const t of trees) {
      const key = t.plotId ?? "unknown";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return map;
  }, [trees]);

  const fitItems = useMemo(
    () =>
      viewMode === "area" && trees.length > 0
        ? trees.map((t) => ({ lat: t.lat, lng: t.lng }))
        : viewMode === "area"
          ? areas.map((area) => ({ lat: area.centerLat, lng: area.centerLng }))
          : trees.map((tree) => ({ lat: tree.lat, lng: tree.lng })),
    [areas, trees, viewMode],
  );

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={initialZoom}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={!compact}
        dragging={!compact}
        doubleClickZoom={!compact}
        zoomControl={!compact}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {fitItems.length > 0 && !placementPin ? <FitBounds items={fitItems} compact={compact} /> : null}
        <ZoomToSelection target={flyToTarget} />
        <MapPressHandler enabled={placementMode} onMapPress={onMapPress} />

        {placementPin ? (
          <CircleMarker
            center={[placementPin.lat, placementPin.lng]}
            radius={12}
            pathOptions={{
              color: colors.surface,
              weight: 3,
              fillColor: "#1D4ED8",
              fillOpacity: 1,
            }}
          />
        ) : null}

        {viewMode === "area"
          ? areas.map((area) => (
              <AreaOverlay
                key={area.id}
                area={area}
                areaTrees={treesByPlot.get(area.id) ?? []}
                onSelect={onSelect}
                compact={compact}
              />
            ))
          : trees.map((tree) => {
              const isSelected = tree.id === selectedId;
              const statusColor = getStatusColor(tree.status);
              return (
                <React.Fragment key={tree.id}>
                  <CircleMarker
                    center={[tree.lat, tree.lng]}
                    radius={isSelected ? (compact ? 11 : 15) : (compact ? 7 : 9)}
                    pathOptions={{
                      color: colors.surface,
                      weight: isSelected ? 3 : 2,
                      fillColor: statusColor,
                      fillOpacity: 0.95,
                    }}
                    eventHandlers={{
                      click: () => onSelect?.({ type: "tree", tree }),
                    }}
                  />
                  {isSelected && (
                    <PulseMarker
                      lat={tree.lat}
                      lng={tree.lng}
                      color={statusColor}
                    />
                  )}
                </React.Fragment>
              );
            })}
      </MapContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 320,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.mintSoft,
  },
});
