import type { PlotMapArea, TreeMapPin } from "./types";
import { getMapCenter, serializeTreesForLeaflet } from "./utils";

const OSM_ATTRIBUTION = "&copy; OpenStreetMap contributors";

export interface LeafletHtmlOptions {
  placementMode?: boolean;
  placementPin?: { lat: number; lng: number } | null;
}

export function buildLeafletHtml(
  trees: TreeMapPin[],
  initialCenter?: { lat: number; lng: number },
  initialZoom = 15,
  compact = false,
  viewMode: "tree" | "area" = "tree",
  areas: PlotMapArea[] = [],
  options: LeafletHtmlOptions = {},
): string {
  const center = initialCenter ?? getMapCenter(trees);
  const serializedTrees = serializeTreesForLeaflet(trees);
  const serializedAreas = areas.map((area) => ({
    id: area.id,
    name: area.name,
    centerLat: area.centerLat,
    centerLng: area.centerLng,
    fillColor: area.fillColor,
    boundaryGeojson: area.boundaryGeojson,
  }));
  const interactionOptions = compact
    ? "zoomControl: false, dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false"
    : "zoomControl: true";
  const enableSelection = !compact;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="" />
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
    <style>
      html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #eef8f1; }
      .leaflet-control-container { ${compact ? "display: none;" : ""} }
      @keyframes treePulse {
        0%   { transform: scale(0.4); opacity: 0.9; }
        100% { transform: scale(3.2); opacity: 0; }
      }
      .pulse-wrap {
        width: 24px; height: 24px;
        position: relative;
      }
      .pulse-ring {
        width: 20px; height: 20px;
        border-radius: 50%;
        border: 2.5px solid var(--pulse-color, #52B788);
        position: absolute;
        top: 2px; left: 2px;
        transform-origin: center center;
        animation: treePulse 1.4s ease-out infinite;
        pointer-events: none;
      }
      .pulse-ring.delay { animation-delay: 0.5s; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script>
      const trees = ${JSON.stringify(serializedTrees)};
      const areas = ${JSON.stringify(serializedAreas)};
      const viewMode = ${JSON.stringify(viewMode)};
      const enableSelection = ${enableSelection};
      const placementMode = ${JSON.stringify(Boolean(options.placementMode))};
      const placementPin = ${JSON.stringify(options.placementPin ?? null)};
      const map = L.map("map", { ${interactionOptions} }).setView([${center.lat}, ${center.lng}], ${initialZoom});

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "${OSM_ATTRIBUTION}",
      }).addTo(map);

      function postSelection(type, id) {
        if (!enableSelection) return;
        const payload = JSON.stringify({ type: type, id: id });
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(payload);
        } else if (window.parent) {
          window.parent.postMessage(payload, "*");
        }
      }

      function postMapPress(lat, lng) {
        const payload = JSON.stringify({ type: "map", lat: lat, lng: lng });
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(payload);
        } else if (window.parent) {
          window.parent.postMessage(payload, "*");
        }
      }

      const layers = [];
      let selectedMarker = null;
      let pulseMarker = null;

      function selectMarker(marker, lat, lng, color) {
        // Reset previous
        if (selectedMarker) selectedMarker.setRadius(${compact ? 7 : 9});
        if (pulseMarker) { pulseMarker.remove(); pulseMarker = null; }
        // Enlarge clicked marker
        marker.setRadius(${compact ? 11 : 15});
        selectedMarker = marker;
        // Pulse ring overlay
        pulseMarker = L.marker([lat, lng], {
          icon: L.divIcon({
            className: '',
            html: '<div class="pulse-wrap"><div class="pulse-ring" style="--pulse-color:' + color + '"></div><div class="pulse-ring delay" style="--pulse-color:' + color + '"></div></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12],
          }),
          interactive: false,
          zIndexOffset: 1000,
        }).addTo(map);
      }

      if (viewMode === "area") {
        // Group trees by plotId so we can build per-area geometry
        var treesByArea = {};
        var allAreaLatLngs = []; // collected for fitBounds at the end
        trees.forEach(function (t) {
          if (!treesByArea[t.plotId]) treesByArea[t.plotId] = [];
          treesByArea[t.plotId].push(t);
          allAreaLatLngs.push([t.lat, t.lng]);
        });

        // Cross product (lng=X, lat=Y). Positive → CCW, negative → CW.
        function cross2d(O, A, B) {
          return (A.lng - O.lng) * (B.lat - O.lat) - (A.lat - O.lat) * (B.lng - O.lng);
        }

        // Gift-wrapping convex hull; returns subset of pts on the outer boundary.
        function convexHull(pts) {
          var n = pts.length;
          if (n <= 2) return pts.slice();
          var start = 0;
          for (var i = 1; i < n; i++) {
            if (pts[i].lng < pts[start].lng ||
                (pts[i].lng === pts[start].lng && pts[i].lat < pts[start].lat)) {
              start = i;
            }
          }
          var hull = [];
          var current = start;
          var safety = 0;
          do {
            hull.push(pts[current]);
            var next = (current + 1) % n;
            for (var j = 0; j < n; j++) {
              if (cross2d(pts[current], pts[next], pts[j]) < 0) next = j;
            }
            current = next;
            safety++;
          } while (current !== start && safety <= n + 2);
          return hull;
        }

        areas.forEach(function (area) {
          var areaTrees = treesByArea[area.id] || [];

          function onAreaClick() {
            if (areaTrees.length > 0) {
              var bounds = L.latLngBounds(areaTrees.map(function (t) { return [t.lat, t.lng]; }));
              map.flyToBounds(bounds, { padding: [48, 48], maxZoom: 17, duration: 0.9 });
            } else {
              map.flyTo([area.centerLat, area.centerLng], 16, { animate: true, duration: 0.8 });
            }
            postSelection("area", area.id);
          }

          if (areaTrees.length >= 3) {
            var hull = convexHull(areaTrees);
            var hullIds = {};
            hull.forEach(function (t) { hullIds[t.id] = true; });

            // Hull polygon — dashed border, soft fill
            var hullLatLngs = hull.map(function (t) { return [t.lat, t.lng]; });
            var polygon = L.polygon(hullLatLngs, {
              color: "#1b4332",
              weight: 1.5,
              dashArray: "6 5",
              fillColor: area.fillColor,
              fillOpacity: 0.18,
            });
            polygon.on("click", onAreaClick);
            polygon.addTo(map);
            layers.push(polygon);

            // Outer tree dots (on hull) — larger, white border
            hull.forEach(function (t) {
              L.circleMarker([t.lat, t.lng], {
                radius: 7,
                color: "#ffffff",
                weight: 2,
                fillColor: area.fillColor,
                fillOpacity: 1,
              }).on("click", onAreaClick).addTo(map);
            });

            // Inner tree dots — smaller, semi-transparent
            areaTrees.forEach(function (t) {
              if (!hullIds[t.id]) {
                L.circleMarker([t.lat, t.lng], {
                  radius: 4,
                  color: area.fillColor,
                  weight: 1,
                  fillColor: area.fillColor,
                  fillOpacity: 0.65,
                }).on("click", onAreaClick).addTo(map);
              }
            });

          } else if (areaTrees.length === 2) {
            // Two trees — draw a dashed connector line + dots
            var line = L.polyline(
              areaTrees.map(function (t) { return [t.lat, t.lng]; }),
              { color: area.fillColor, weight: 2.5, dashArray: "6 5" }
            );
            line.on("click", onAreaClick);
            line.addTo(map);
            layers.push(line);
            areaTrees.forEach(function (t) {
              L.circleMarker([t.lat, t.lng], {
                radius: 7,
                color: "#ffffff",
                weight: 2,
                fillColor: area.fillColor,
                fillOpacity: 1,
              }).on("click", onAreaClick).addTo(map);
            });

          } else if (areaTrees.length === 1) {
            // Single tree — show as a prominent dot
            var dot = L.circleMarker([areaTrees[0].lat, areaTrees[0].lng], {
              radius: 10,
              color: "#ffffff",
              weight: 2.5,
              fillColor: area.fillColor,
              fillOpacity: 1,
            });
            dot.on("click", onAreaClick);
            dot.addTo(map);
            layers.push(dot);

          } else {
            // No trees yet — fall back to boundary GeoJSON or a placeholder circle
            var layer;
            if (area.boundaryGeojson && area.boundaryGeojson.type === "Polygon") {
              layer = L.geoJSON(area.boundaryGeojson, {
                style: {
                  color: "#1b4332",
                  weight: 2,
                  fillColor: area.fillColor,
                  fillOpacity: 0.38,
                },
              });
            } else {
              layer = L.circle([area.centerLat, area.centerLng], {
                radius: 60,
                color: "#1b4332",
                weight: 2,
                dashArray: "5 4",
                fillColor: area.fillColor,
                fillOpacity: 0.38,
              });
            }
            layer.on("click", onAreaClick);
            layer.addTo(map);
            layers.push(layer);
          }
        });
      } else {
        trees.forEach(function (tree) {
          const marker = L.circleMarker([tree.lat, tree.lng], {
            radius: ${compact ? 7 : 9},
            color: "#ffffff",
            weight: 2,
            fillColor: tree.color,
            fillOpacity: 0.95,
          });

          marker.on("click", function () {
            selectMarker(marker, tree.lat, tree.lng, tree.color);
            map.flyTo([tree.lat, tree.lng], 18, { animate: true, duration: 0.8 });
            postSelection("tree", tree.id);
          });
          marker.addTo(map);
          layers.push(marker);
        });
      }

      let placementMarker = null;
      function renderPlacementPin(pin) {
        if (placementMarker) {
          placementMarker.remove();
          placementMarker = null;
        }
        if (!pin) return;
        placementMarker = L.circleMarker([pin.lat, pin.lng], {
          radius: 12,
          color: "#ffffff",
          weight: 3,
          fillColor: "#1D4ED8",
          fillOpacity: 1,
        }).addTo(map);
      }

      renderPlacementPin(placementPin);

      if (placementPin) {
        map.setView([placementPin.lat, placementPin.lng], ${initialZoom});
      } else if (viewMode === "area" && allAreaLatLngs.length > 0) {
        map.fitBounds(L.latLngBounds(allAreaLatLngs), {
          padding: [${compact ? 28 : 48}, ${compact ? 28 : 48}],
          maxZoom: ${compact ? 15 : 17},
        });
      } else if (layers.length >= 1) {
        const group = L.featureGroup(layers);
        map.fitBounds(group.getBounds().pad(${compact ? 0.2 : 0.3}));
      } else if (layers.length === 0) {
        map.setView([${center.lat}, ${center.lng}], ${compact ? 13 : 12});
      }

      if (placementMode) {
        map.on("click", function (e) {
          const lat = e.latlng.lat;
          const lng = e.latlng.lng;
          postMapPress(lat, lng);
          renderPlacementPin({ lat: lat, lng: lng });
        });
      }
    </script>
  </body>
</html>`;
}
