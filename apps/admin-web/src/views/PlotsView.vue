<template>
  <div class="admin-page plots-page">
    <PageHeader title="Plots" subtitle="Groves and ownership" :icon="MapPinned" icon-tone="teal" />

    <div v-if="!loading" class="plots-stats">
      <div class="plots-stat"><span class="plots-stat__value">{{ plots.length }}</span><span class="plots-stat__label">Plots</span></div>
      <div class="plots-stat"><span class="plots-stat__value">{{ totalTrees }}</span><span class="plots-stat__label">Trees</span></div>
      <div class="plots-stat"><span class="plots-stat__value">{{ totalInvestors }}</span><span class="plots-stat__label">Co-Planters</span></div>
      <div class="plots-stat"><span class="plots-stat__value">{{ unassignedStewardPlots }}</span><span class="plots-stat__label">No steward</span></div>
    </div>

    <section class="admin-card plots-form-card">
      <form class="plots-form" @submit.prevent="handleCreate">
        <div class="plots-form__field">
          <label class="admin-label" for="plot-name">Name</label>
          <input id="plot-name" v-model="name" required class="admin-field" placeholder="Laguna Grove A" />
        </div>
        <div class="plots-form__field plots-form__field--sm">
          <label class="admin-label" for="plot-ha">Ha</label>
          <input id="plot-ha" v-model.number="hectares" type="number" step="0.01" min="0.01" required class="admin-field" />
        </div>
        <div class="plots-form__field">
          <label class="admin-label" for="plot-species">Species <span class="plots-optional">opt</span></label>
          <input id="plot-species" v-model="species" class="admin-field" placeholder="Mahogany" />
        </div>
        <div class="plots-form__field plots-form__field--sm">
          <label class="admin-label" for="plot-lat">Lat</label>
          <input id="plot-lat" v-model.number="centerLat" type="number" step="0.000001" required class="admin-field" />
        </div>
        <div class="plots-form__field plots-form__field--sm">
          <label class="admin-label" for="plot-lng">Lng</label>
          <input id="plot-lng" v-model.number="centerLng" type="number" step="0.000001" required class="admin-field" />
        </div>
        <button type="submit" :disabled="creating" class="admin-btn-primary plots-form__submit">
          <MapPinned :size="15" />
          {{ creating ? "Creating…" : "Create" }}
        </button>
      </form>
      <p v-if="error" class="plots-error">{{ error }}</p>
    </section>

    <section class="admin-card plots-history">
      <div class="plots-history__head">
        <h2>All plots</h2>
        <router-link to="/dashboard/map" class="plots-history__link">Map →</router-link>
      </div>

      <p v-if="loading" class="plots-loading">Loading…</p>
      <div v-else-if="plots.length === 0" class="empty-state plots-empty">
        <div class="empty-state__icon"><MapPinned :size="20" /></div>
        <p class="empty-state__text">No plots yet.</p>
      </div>
      <div v-else class="plots-table-wrap">
        <table class="admin-table plots-table">
          <thead>
            <tr>
              <th>Plot</th>
              <th>Size</th>
              <th>Health</th>
              <th>Co-Planters</th>
              <th>Steward</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="plot in plots" :key="plot.id">
              <td class="plots-table__name">
                {{ plot.name }}
                <span class="plots-table__sub">{{ plot.species ?? "—" }} · {{ plot.status }}</span>
              </td>
              <td class="plots-table__muted">{{ plot.hectares }} ha · {{ plot.treeCount }} trees</td>
              <td class="plots-table__health">
                <div class="health-badges-group">
                  <span class="health-badge health-badge--ok" title="Healthy">{{ plot.healthyCount }}</span>
                  <span class="health-badge health-badge--watch" title="Due Care">{{ plot.monitoringCount }}</span>
                  <span class="health-badge health-badge--risk" title="Intensive Care">{{ plot.atRiskCount }}</span>
                </div>
              </td>
              <td class="plots-table__muted">{{ formatParties(plot.investors) }}</td>
              <td class="plots-table__muted">{{ formatParties(plot.stewards) || "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { MapPinned } from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import { api, type AdminPlot, type PlotParty } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";

const plots = ref<AdminPlot[]>([]);
const name = ref("");
const hectares = ref(1);
const species = ref("");
const centerLat = ref(14.17);
const centerLng = ref(121.24);
const status = ref<"ACTIVE" | "INACTIVE" | "PLANTING">("ACTIVE");
const loading = ref(true);
const creating = ref(false);
const error = ref("");

const totalTrees = computed(() => plots.value.reduce((sum, p) => sum + p.treeCount, 0));
const totalInvestors = computed(() => plots.value.reduce((sum, p) => sum + (p.investorCount ?? 0), 0));
const unassignedStewardPlots = computed(() => plots.value.filter((p) => !(p.stewardCount ?? 0)).length);

function formatParties(list?: PlotParty[]) {
  if (!list?.length) return "—";
  const text = list.map((p) => p.fullName).join(", ");
  return text.length > 36 ? `${text.slice(0, 33)}…` : text;
}

async function loadPlots() {
  const token = getAdminToken();
  if (!token) return;
  plots.value = (await api.getPlots(token)).plots;
}

async function handleCreate() {
  const token = getAdminToken();
  if (!token) return;
  error.value = "";
  creating.value = true;
  try {
    await api.createPlot(token, {
      name: name.value.trim(),
      hectares: hectares.value,
      centerLat: centerLat.value,
      centerLng: centerLng.value,
      species: species.value.trim() || undefined,
      status: status.value,
    });
    name.value = "";
    hectares.value = 1;
    species.value = "";
    await loadPlots();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to create plot";
  } finally {
    creating.value = false;
  }
}

onMounted(async () => {
  try {
    await loadPlots();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load plots";
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.plots-stats { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 1.25rem; }
.plots-stat {
  display: flex; align-items: baseline; gap: 0.4rem;
  padding: 0.5rem 1rem; border-radius: 999px;
  background: white; border: 1px solid var(--jt-border); box-shadow: var(--jt-shadow);
  transition: var(--transition-smooth);
}
.plots-stat:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(27, 67, 50, 0.05);
  border-color: var(--jt-border-strong);
}
.plots-stat__value { font-size: 0.9rem; font-weight: 700; color: var(--jt-green-dark); }
.plots-stat__label { font-size: 0.7rem; font-weight: 600; color: var(--jt-sage-muted); text-transform: uppercase; letter-spacing: 0.06em; }
.plots-form-card { margin-top: 1rem; padding: 1.25rem; }
.plots-form { display: grid; gap: 0.85rem; align-items: end; }
@media (min-width: 900px) {
  .plots-form { grid-template-columns: 1.2fr 5rem 1fr 6.5rem 6.5rem auto; }
}
.plots-form__submit { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; white-space: nowrap; height: 2.75rem; }
.plots-optional { font-weight: 500; text-transform: none; letter-spacing: 0; color: var(--jt-sage-muted); font-size: 0.6rem; }
.plots-error { margin: 0.75rem 0 0; font-size: 0.8rem; color: #dc2626; }
.plots-history { margin-top: 1rem; padding: 0; overflow: hidden; }
.plots-history__head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0.85rem var(--jt-table-pad-x); border-bottom: 1px solid var(--jt-border);
  background: var(--jt-surface);
}
.plots-history__head h2 { margin: 0; font-size: 0.9rem; font-weight: 700; color: var(--jt-green-dark); }
.plots-history__link { font-size: 0.8rem; font-weight: 600; color: var(--jt-green); text-decoration: none; transition: var(--transition-smooth); }
.plots-history__link:hover { color: var(--jt-green-bright); transform: translateX(2px); }
.plots-loading { padding: 2rem var(--jt-table-pad-x); font-size: 0.85rem; color: var(--jt-sage); }
.plots-empty { margin: 1.25rem; padding: 2.5rem 1.5rem; }
.plots-table-wrap { overflow-x: auto; }
.plots-table__name { font-weight: 600; color: var(--jt-green-dark); }
.plots-table__sub { display: block; margin-top: 0.2rem; font-size: 0.75rem; font-weight: 500; color: var(--jt-sage-muted); }
.plots-table__muted { color: var(--jt-sage); max-width: 12rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Health badges layout */
.plots-table__health { font-variant-numeric: tabular-nums; }
.health-badges-group {
  display: inline-flex;
  gap: 0.35rem;
}
.health-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.6rem;
  height: 1.35rem;
  padding: 0 0.4rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 700;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
}
.health-badge--ok {
  background: #ecfdf3;
  color: #15803d;
  border: 1px solid rgba(22, 163, 74, 0.15);
}
.health-badge--watch {
  background: #fffbeb;
  color: #d97706;
  border: 1px solid rgba(217, 119, 6, 0.15);
}
.health-badge--risk {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid rgba(220, 38, 38, 0.15);
}
</style>
