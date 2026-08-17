<template>
  <div class="admin-page map-page">
    <PageHeader title="Map" subtitle="Plot areas and tree health" :icon="Globe" icon-tone="teal">
      <template #actions>
        <div class="map-toolbar">
          <button
            v-for="mode in viewModes"
            :key="mode.value"
            type="button"
            class="admin-filter-chip"
            :class="{ active: viewMode === mode.value }"
            @click="viewMode = mode.value"
          >
            {{ mode.label }}
          </button>
        </div>
      </template>
    </PageHeader>

    <div v-if="!loading" class="map-stats">
      <div class="map-stat"><span class="map-stat__value">{{ plots.length }}</span><span class="map-stat__label">Plots</span></div>
      <div class="map-stat"><span class="map-stat__value">{{ trees.length }}</span><span class="map-stat__label">Trees</span></div>
      <div class="map-stat"><span class="map-stat__value map-stat__value--risk">{{ atRiskCount }}</span><span class="map-stat__label">Intensive Care</span></div>
      <span class="map-legend"><i class="dot ok"></i>Healthy <i class="dot watch"></i>Due Care <i class="dot risk"></i>Intensive Care</span>
    </div>

    <section class="admin-card map-shell">
      <p v-if="loading" class="map-loading">Loading…</p>
      <p v-else-if="error" class="map-error">{{ error }}</p>
      <div v-show="!loading && !error" ref="mapEl" class="map-canvas"></div>
    </section>

    <Teleport to="body">
      <Transition name="tree-modal">
        <div v-if="treeModalOpen && selectedTree" class="tree-modal-backdrop" @click.self="closeTreeModal">
          <article
            class="tree-modal"
            role="dialog"
            aria-labelledby="tree-modal-title"
            :style="{ '--modal-accent': statusTheme(selectedTree.status).accent }"
          >
            <div class="tree-modal__accent" />

            <div class="tree-modal__photo">
              <img
                v-if="treePhotoUrl(selectedTree.photoUrl)"
                :src="treePhotoUrl(selectedTree.photoUrl)!"
                :alt="`${selectedTree.tag} photo`"
                class="tree-modal__photo-img"
              />
              <div v-else class="tree-modal__photo-placeholder">
                <TreeDeciduous :size="40" />
                <span>No photo yet</span>
              </div>
            </div>

            <div class="tree-modal__head">
              <div class="tree-modal__identity">
                <div class="tree-modal__icon" :style="{ background: statusTheme(selectedTree.status).soft, color: statusTheme(selectedTree.status).text }">
                  <TreeDeciduous :size="26" />
                </div>
                <div class="tree-modal__title-wrap">
                  <h3 id="tree-modal-title" class="tree-modal__tag">{{ selectedTree.tag }}</h3>
                  <p class="tree-modal__species">{{ selectedTree.species }}</p>
                </div>
              </div>
              <div class="tree-modal__actions">
                <span
                  class="tree-modal__status"
                  :style="{
                    background: statusTheme(selectedTree.status).soft,
                    color: statusTheme(selectedTree.status).text,
                    borderColor: statusTheme(selectedTree.status).accent + '44',
                  }"
                >
                  {{ statusTheme(selectedTree.status).label }}
                </span>
                <button type="button" class="tree-modal__close" aria-label="Close" @click="closeTreeModal">
                  <X :size="20" />
                </button>
              </div>
            </div>

            <div class="tree-modal__chips">
              <div class="tree-modal__chip tree-modal__chip--plot">
                <MapPinned :size="18" />
                <span>{{ selectedTree.plot }}</span>
              </div>
              <div class="tree-modal__chip tree-modal__chip--height">
                <Ruler :size="18" />
                <span>{{ selectedTree.height != null ? `${selectedTree.height} m` : "—" }}</span>
              </div>
              <div class="tree-modal__chip tree-modal__chip--age">
                <Clock :size="18" />
                <span>{{ formatAge(selectedTree) }}</span>
              </div>
              <div
                class="tree-modal__chip tree-modal__chip--moisture"
                :style="{
                  background: moistureTone(selectedTree.soilMoisture).bg,
                  color: moistureTone(selectedTree.soilMoisture).text,
                }"
              >
                <Droplets :size="18" :style="{ color: moistureTone(selectedTree.soilMoisture).icon }" />
                <span>{{ selectedTree.soilMoisture != null ? `${selectedTree.soilMoisture}%` : "—" }}</span>
              </div>
              <div class="tree-modal__chip tree-modal__chip--date">
                <Calendar :size="18" />
                <span>{{ selectedTree.lastMeasuredAt ? formatDate(selectedTree.lastMeasuredAt) : "—" }}</span>
              </div>
            </div>

            <p class="tree-modal__meta">
              <User :size="16" />
              <span>{{ selectedTree.updatedBy ?? "No steward" }}</span>
              <span class="tree-modal__meta-dot">·</span>
              <span class="tree-modal__meta-gps">{{ selectedTree.lat.toFixed(4) }}, {{ selectedTree.lng.toFixed(4) }}</span>
            </p>

            <div v-if="selectedTree.owners.length" class="tree-modal__owners">
              <Coins :size="18" />
              <span>{{ selectedTree.owners.map((o) => `${o.fullName} (${o.hectaresOwned} ha)`).join(" · ") }}</span>
            </div>
          </article>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Calendar, Clock, Coins, Droplets, Globe, MapPinned, Ruler, TreeDeciduous, User, X } from "lucide-vue-next";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import PageHeader from "@/components/PageHeader.vue";
import { api, type MapPlot, type MapTree } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";
import { mediaUrl } from "@/lib/media";
import { convexHull, geoJsonToPositions, treeStatusColor } from "@/lib/mapGeometry";

type ViewMode = "areas" | "trees" | "both";

const mapEl = ref<HTMLElement | null>(null);
const plots = ref<MapPlot[]>([]);
const trees = ref<MapTree[]>([]);
const loading = ref(true);
const error = ref("");
const viewMode = ref<ViewMode>("both");
const selectedTreeId = ref<string | null>(null);
const treeModalOpen = ref(false);

const viewModes = [
  { value: "areas" as const, label: "Areas" },
  { value: "trees" as const, label: "Trees" },
  { value: "both" as const, label: "Both" },
];

let map: L.Map | null = null;
let areaLayer: L.LayerGroup | null = null;
let treeLayer: L.LayerGroup | null = null;
let pulseLayer: L.Layer | null = null;
let skipFitBounds = false;
let modalTimer: ReturnType<typeof setTimeout> | null = null;

const selectedTree = computed(() => trees.value.find((t) => t.id === selectedTreeId.value) ?? null);

const atRiskCount = computed(
  () => trees.value.filter((t) => t.status === "AT_RISK" || t.status === "DEAD").length,
);

const treesByPlot = computed(() => {
  const mapByPlot = new Map<string, MapTree[]>();
  for (const tree of trees.value) {
    const list = mapByPlot.get(tree.plotId) ?? [];
    list.push(tree);
    mapByPlot.set(tree.plotId, list);
  }
  return mapByPlot;
});

function statusTheme(status: string) {
  switch (status) {
    case "HEALTHY":
      return { accent: "#52B788", soft: "#e8f8ef", text: "#1b7a3d", label: "Healthy" };
    case "MONITORING":
      return { accent: "#F4A261", soft: "#fff4e8", text: "#c45d12", label: "Due Care" };
    case "AT_RISK":
      return { accent: "#E63946", soft: "#fdeced", text: "#b42318", label: "Intensive Care" };
    default:
      return { accent: "#8fa89a", soft: "#f3f5f4", text: "#64748b", label: "Dead" };
  }
}

function moistureTone(value: number | null) {
  if (value == null) return { bg: "#f3f5f4", text: "#64748b", icon: "#94a3b8" };
  if (value < 15) return { bg: "#fdeced", text: "#b42318", icon: "#e63946" };
  if (value < 30) return { bg: "#fff4e8", text: "#c45d12", icon: "#f4a261" };
  return { bg: "#e8f4fc", text: "#1d6fa8", icon: "#3b9fd9" };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function formatAge(tree: MapTree) {
  if (tree.ageYears != null) {
    if (tree.ageYears < 1) return `${Math.round(tree.ageYears * 12)} mo`;
    return `${tree.ageYears.toFixed(1)} yr`;
  }
  if (tree.plantedAt) {
    const months = Math.max(
      0,
      Math.floor((Date.now() - new Date(tree.plantedAt).getTime()) / (30.44 * 24 * 60 * 60 * 1000)),
    );
    if (months < 12) return `${months} mo`;
    return `${(months / 12).toFixed(1)} yr`;
  }
  return "—";
}

function treePhotoUrl(url: string | null) {
  return mediaUrl(url);
}

function plotPopupHtml(plot: MapPlot) {
  const investors = plot.investors.length
    ? plot.investors.map((i) => `${i.fullName} (${i.hectaresOwned} ha)`).join("<br>")
    : "No co-planters";
  return `<strong>${plot.name}</strong><br>${plot.hectares} ha · ${plot.treeCount} trees<br>${plot.healthyCount}/${plot.monitoringCount}/${plot.atRiskCount} health<br>${investors}`;
}

const TREE_RADIUS = { both: 9, trees: 11, selected: 14 };
const HULL_DOT_RADIUS = 8;
const INNER_DOT_RADIUS = 5;
const SINGLE_TREE_RADIUS = 12;
const PLOT_CENTER_RADIUS = 16;
const FLY_ZOOM = 17;

function bindPlotPopup(layer: L.Layer, plot: MapPlot) {
  layer.bindPopup(plotPopupHtml(plot));
}

function bindTreeClick(layer: L.Layer, tree: MapTree) {
  layer.on("click", () => selectTree(tree));
}

function clearPulse() {
  if (pulseLayer && map) {
    map.removeLayer(pulseLayer);
    pulseLayer = null;
  }
}

function updatePulse(tree: MapTree) {
  if (!map) return;
  clearPulse();
  const color = treeStatusColor(tree.status);
  pulseLayer = L.marker([tree.lat, tree.lng], {
    icon: L.divIcon({
      className: "map-tree-pulse-wrap",
      html: `<div class="map-tree-pulse" style="--pulse-color:${color}"></div>`,
      iconSize: [48, 48],
      iconAnchor: [24, 24],
    }),
    interactive: false,
    zIndexOffset: 1000,
  }).addTo(map);
}

function selectTree(tree: MapTree) {
  if (modalTimer) {
    clearTimeout(modalTimer);
    modalTimer = null;
  }

  selectedTreeId.value = tree.id;
  treeModalOpen.value = false;
  skipFitBounds = true;
  renderLayers();
  updatePulse(tree);

  map?.flyTo([tree.lat, tree.lng], FLY_ZOOM, { animate: true, duration: 0.85 });

  modalTimer = setTimeout(() => {
    treeModalOpen.value = true;
    modalTimer = null;
  }, 480);
}

function closeTreeModal() {
  treeModalOpen.value = false;
  selectedTreeId.value = null;
  clearPulse();
  skipFitBounds = true;
  renderLayers();
}

function addPlotAreaGeometry(plot: MapPlot, plotTrees: MapTree[], layer: L.LayerGroup) {
  const fillColor = plot.fillColor ?? "#52B788";

  if (plotTrees.length >= 3) {
    const hull = convexHull(plotTrees.map((t) => ({ lat: t.lat, lng: t.lng })));
    const hullKey = (p: { lat: number; lng: number }) => `${p.lat},${p.lng}`;
    const hullSet = new Set(hull.map(hullKey));

    const polygon = L.polygon(hull.map((p) => [p.lat, p.lng] as [number, number]), {
      color: "#1b4332",
      weight: 1.5,
      dashArray: "6 5",
      fillColor,
      fillOpacity: 0.2,
    });
    bindPlotPopup(polygon, plot);
    layer.addLayer(polygon);

    for (const p of hull) {
      const tree = plotTrees.find((t) => hullKey(t) === hullKey(p));
      const vertex = L.circleMarker([p.lat, p.lng], {
        radius: tree?.id === selectedTreeId.value ? HULL_DOT_RADIUS + 2 : HULL_DOT_RADIUS,
        color: tree?.id === selectedTreeId.value ? treeStatusColor(tree.status) : "#ffffff",
        weight: tree?.id === selectedTreeId.value ? 3 : 2.5,
        fillColor: tree ? treeStatusColor(tree.status) : fillColor,
        fillOpacity: 1,
      });
      if (tree) bindTreeClick(vertex, tree);
      else bindPlotPopup(vertex, plot);
      layer.addLayer(vertex);
    }

    for (const tree of plotTrees) {
      if (hullSet.has(hullKey(tree))) continue;
      const isSelected = tree.id === selectedTreeId.value;
      const inner = L.circleMarker([tree.lat, tree.lng], {
        radius: isSelected ? INNER_DOT_RADIUS + 3 : INNER_DOT_RADIUS,
        color: isSelected ? "#ffffff" : treeStatusColor(tree.status),
        weight: isSelected ? 2.5 : 1.5,
        fillColor: treeStatusColor(tree.status),
        fillOpacity: isSelected ? 1 : 0.75,
      });
      bindTreeClick(inner, tree);
      layer.addLayer(inner);
    }
    return;
  }

  if (plotTrees.length === 2) {
    const outline = L.polygon(
      plotTrees.map((t) => [t.lat, t.lng] as [number, number]),
      { color: fillColor, weight: 2.5, dashArray: "6 5", fill: false },
    );
    bindPlotPopup(outline, plot);
    layer.addLayer(outline);

    for (const tree of plotTrees) {
      const isSelected = tree.id === selectedTreeId.value;
      const dot = L.circleMarker([tree.lat, tree.lng], {
        radius: isSelected ? HULL_DOT_RADIUS + 2 : HULL_DOT_RADIUS,
        color: isSelected ? treeStatusColor(tree.status) : "#ffffff",
        weight: isSelected ? 3 : 2.5,
        fillColor: treeStatusColor(tree.status),
        fillOpacity: 1,
      });
      bindTreeClick(dot, tree);
      layer.addLayer(dot);
    }
    return;
  }

  if (plotTrees.length === 1) {
    const tree = plotTrees[0];
    const isSelected = tree.id === selectedTreeId.value;
    const dot = L.circleMarker([tree.lat, tree.lng], {
      radius: isSelected ? SINGLE_TREE_RADIUS + 3 : SINGLE_TREE_RADIUS,
      color: isSelected ? treeStatusColor(tree.status) : "#ffffff",
      weight: isSelected ? 3 : 2.5,
      fillColor: treeStatusColor(tree.status),
      fillOpacity: 1,
    });
    bindTreeClick(dot, tree);
    layer.addLayer(dot);
    return;
  }

  const boundary = geoJsonToPositions(plot.boundaryGeojson);
  if (boundary && boundary.length >= 3) {
    const polygon = L.polygon(boundary, {
      color: "#1b4332",
      weight: 1.5,
      dashArray: "6 5",
      fillColor,
      fillOpacity: 0.22,
    });
    bindPlotPopup(polygon, plot);
    layer.addLayer(polygon);
    return;
  }

  const center = L.circleMarker([plot.centerLat, plot.centerLng], {
    radius: PLOT_CENTER_RADIUS,
    color: "#1b4332",
    weight: 2,
    dashArray: "5 4",
    fillColor,
    fillOpacity: 0.45,
  });
  bindPlotPopup(center, plot);
  layer.addLayer(center);
}

function renderLayers() {
  if (!map) return;

  if (areaLayer) {
    areaLayer.clearLayers();
    map.removeLayer(areaLayer);
  }
  if (treeLayer) {
    treeLayer.clearLayers();
    map.removeLayer(treeLayer);
  }

  areaLayer = L.layerGroup();
  treeLayer = L.layerGroup();

  if (viewMode.value === "areas" || viewMode.value === "both") {
    for (const plot of plots.value) {
      const plotTrees = treesByPlot.value.get(plot.id) ?? [];
      addPlotAreaGeometry(plot, plotTrees, areaLayer);
    }
    areaLayer.addTo(map);
  }

  if (viewMode.value === "trees" || viewMode.value === "both") {
    const baseRadius = viewMode.value === "both" ? TREE_RADIUS.both : TREE_RADIUS.trees;
    for (const tree of trees.value) {
      const isSelected = tree.id === selectedTreeId.value;
      const color = treeStatusColor(tree.status);
      const marker = L.circleMarker([tree.lat, tree.lng], {
        radius: isSelected ? TREE_RADIUS.selected : baseRadius,
        color: "#ffffff",
        fillColor: color,
        fillOpacity: 0.95,
        weight: isSelected ? 3.5 : 2.5,
      });
      bindTreeClick(marker, tree);
      treeLayer.addLayer(marker);
    }
    treeLayer.addTo(map);
  }

  if (selectedTree.value) {
    updatePulse(selectedTree.value);
  }

  if (skipFitBounds) {
    skipFitBounds = false;
    return;
  }

  const bounds: L.LatLngExpression[] = [];
  for (const plot of plots.value) bounds.push([plot.centerLat, plot.centerLng]);
  for (const tree of trees.value) bounds.push([tree.lat, tree.lng]);
  if (bounds.length > 0) {
    map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 15 });
  }
}

watch(viewMode, () => {
  closeTreeModal();
  renderLayers();
});

onMounted(async () => {
  const token = getAdminToken();
  if (!token) return;

  try {
    const data = await api.getMapData(token);
    plots.value = data.plots;
    trees.value = data.trees;
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load map";
    loading.value = false;
    return;
  }

  if (!mapEl.value) {
    loading.value = false;
    return;
  }

  const defaultCenter: L.LatLngExpression = plots.value[0]
    ? [plots.value[0].centerLat, plots.value[0].centerLng]
    : [14.17, 121.24];

  map = L.map(mapEl.value, { zoomControl: true }).setView(defaultCenter, 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; OSM',
    maxZoom: 19,
  }).addTo(map);

  renderLayers();
  loading.value = false;
  setTimeout(() => map?.invalidateSize(), 100);
});

onUnmounted(() => {
  if (modalTimer) clearTimeout(modalTimer);
  clearPulse();
  map?.remove();
  map = null;
});
</script>

<style scoped>
.map-toolbar { display: flex; flex-wrap: wrap; gap: 0.35rem; }
.map-stats {
  display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem;
  margin-top: 1.25rem;
}
.map-stat {
  display: flex; align-items: baseline; gap: 0.4rem;
  padding: 0.45rem 0.85rem; border-radius: 999px;
  background: white; border: 1px solid var(--jt-border); box-shadow: var(--jt-shadow);
}
.map-stat__value { font-size: 0.9rem; font-weight: 700; color: var(--jt-green-dark); }
.map-stat__value--risk { color: #dc2626; }
.map-stat__label { font-size: 0.7rem; font-weight: 600; color: var(--jt-sage-muted); text-transform: uppercase; letter-spacing: 0.06em; }
.map-legend {
  margin-left: auto;
  font-size: 0.7rem; font-weight: 600; color: var(--jt-sage-muted);
  display: inline-flex; align-items: center; gap: 0.5rem;
}
.map-legend .dot {
  display: inline-block; width: 0.45rem; height: 0.45rem; border-radius: 999px; margin-right: 0.15rem;
}
.map-legend .dot.ok { background: #52b788; }
.map-legend .dot.watch { background: #f4a261; }
.map-legend .dot.risk { background: #e63946; }
.map-shell { margin-top: 1rem; overflow: hidden; padding: 0; position: relative; }
.map-canvas { height: 520px; width: 100%; }
.map-loading, .map-error { padding: 1.25rem; font-size: 0.85rem; }
.map-error { color: #dc2626; }
:deep(.leaflet-container) { font-family: inherit; z-index: 0; }

:deep(.map-tree-pulse-wrap) {
  background: transparent;
  border: none;
}
:deep(.map-tree-pulse) {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 2.5px solid var(--pulse-color);
  animation: mapTreePulse 1.4s ease-out infinite;
  pointer-events: none;
}
@keyframes mapTreePulse {
  0% { transform: scale(0.35); opacity: 0.9; }
  100% { transform: scale(1.2); opacity: 0; }
}

.tree-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 1rem;
  background: rgb(15 35 28 / 0.4);
  backdrop-filter: blur(3px);
}
@media (min-width: 640px) {
  .tree-modal-backdrop { align-items: center; }
}

.tree-modal {
  position: relative;
  width: min(100%, 34rem);
  padding: 0 1.35rem 1.35rem;
  border-radius: 1.15rem;
  overflow: hidden;
  background: white;
  border: 1px solid rgb(0 0 0 / 0.06);
  box-shadow: 0 20px 50px rgb(27 67 50 / 0.24);
}
.tree-modal__accent {
  height: 5px;
  margin: 0 -1.35rem 0;
  background: linear-gradient(90deg, var(--modal-accent), color-mix(in srgb, var(--modal-accent) 55%, white));
}
.tree-modal__photo {
  margin: 0 -1.35rem;
  height: 11rem;
  overflow: hidden;
  background: linear-gradient(135deg, #e8f5ef, #d8f3dc);
}
.tree-modal__photo-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.tree-modal__photo-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 100%;
  color: #8fa89a;
  font-size: 0.82rem;
  font-weight: 600;
}
.tree-modal__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 1rem;
}
.tree-modal__identity {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  min-width: 0;
}
.tree-modal__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.25rem;
  height: 3.25rem;
  border-radius: 0.85rem;
  flex-shrink: 0;
}
.tree-modal__title-wrap { min-width: 0; }
.tree-modal__tag {
  margin: 0;
  font-family: ui-monospace, monospace;
  font-size: 1.35rem;
  font-weight: 700;
  color: #1b4332;
  line-height: 1.2;
}
.tree-modal__species {
  margin: 0.2rem 0 0;
  font-size: 0.95rem;
  color: #8fa89a;
}
.tree-modal__actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}
.tree-modal__status {
  padding: 0.35rem 0.75rem;
  border-radius: 999px;
  border: 1px solid;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
}
.tree-modal__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border: none;
  border-radius: 0.55rem;
  background: #f3f7f5;
  color: #8fa89a;
  cursor: pointer;
}
.tree-modal__close:hover { background: #e8f3ec; color: #1b4332; }

.tree-modal__chips {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.65rem;
  margin-top: 1.1rem;
}
@media (max-width: 520px) {
  .tree-modal__chips { grid-template-columns: repeat(2, 1fr); }
}
.tree-modal__chip {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.7rem 0.85rem;
  border-radius: 0.7rem;
  font-size: 0.92rem;
  font-weight: 600;
  line-height: 1.25;
  min-width: 0;
}
.tree-modal__chip span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tree-modal__chip--plot { background: #e8f5ef; color: #1a6b4a; }
.tree-modal__chip--plot svg { color: #2d6a4f; flex-shrink: 0; }
.tree-modal__chip--height { background: #edf7f0; color: #2d6a4f; }
.tree-modal__chip--height svg { color: #52b788; flex-shrink: 0; }
.tree-modal__chip--age { background: #f3effa; color: #5b4b8a; }
.tree-modal__chip--age svg { color: #7c6bbb; flex-shrink: 0; }
.tree-modal__chip--date { background: #f4f6f8; color: #5c6b7a; }
.tree-modal__chip--date svg { color: #8fa89a; flex-shrink: 0; }
.tree-modal__chip--moisture svg { flex-shrink: 0; }

.tree-modal__meta {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0.9rem 0 0;
  padding: 0.7rem 0.85rem;
  border-radius: 0.7rem;
  background: #f7fcf9;
  font-size: 0.88rem;
  color: #52796f;
}
.tree-modal__meta svg { color: #8fa89a; flex-shrink: 0; }
.tree-modal__meta-dot { color: #c5d5cc; }
.tree-modal__meta-gps {
  font-family: ui-monospace, monospace;
  font-size: 0.82rem;
  color: #8fa89a;
}

.tree-modal__owners {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  margin-top: 0.75rem;
  padding: 0.75rem 0.9rem;
  border-radius: 0.7rem;
  background: linear-gradient(135deg, #fff8e8, #fef3d6);
  border: 1px solid #f5dfa0;
  font-size: 0.88rem;
  font-weight: 600;
  line-height: 1.4;
  color: #9a6700;
}
.tree-modal__owners svg { color: #d4a017; flex-shrink: 0; margin-top: 0.15rem; }

.tree-modal-enter-active,
.tree-modal-leave-active {
  transition: opacity 0.28s ease;
}
.tree-modal-enter-active .tree-modal,
.tree-modal-leave-active .tree-modal {
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease;
}
.tree-modal-enter-from,
.tree-modal-leave-to {
  opacity: 0;
}
.tree-modal-enter-from .tree-modal,
.tree-modal-leave-to .tree-modal {
  transform: translateY(1rem) scale(0.97);
  opacity: 0;
}
</style>
