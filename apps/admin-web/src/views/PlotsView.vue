<template>
  <div class="admin-page plots-page">
    <PageHeader title="Plots" subtitle="Groves and ownership" :icon="MapPinned" icon-tone="teal" />

    <div v-if="!loading" class="plots-stats">
      <div class="plots-stat"><span class="plots-stat__value">{{ plots.length }}</span><span class="plots-stat__label">Plots</span></div>
      <div class="plots-stat"><span class="plots-stat__value">{{ totalTrees }}</span><span class="plots-stat__label">Trees</span></div>
      <div class="plots-stat"><span class="plots-stat__value">{{ totalInvestors }}</span><span class="plots-stat__label">Investors</span></div>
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
              <th>Investors</th>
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
                <span class="ok">{{ plot.healthyCount }}</span>/<span class="watch">{{ plot.monitoringCount }}</span>/<span class="risk">{{ plot.atRiskCount }}</span>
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
  padding: 0.45rem 0.85rem; border-radius: 999px;
  background: white; border: 1px solid var(--jt-border); box-shadow: var(--jt-shadow);
}
.plots-stat__value { font-size: 0.9rem; font-weight: 700; color: var(--jt-green-dark); }
.plots-stat__label { font-size: 0.7rem; font-weight: 600; color: var(--jt-sage-muted); text-transform: uppercase; letter-spacing: 0.06em; }
.plots-form-card { margin-top: 1rem; padding: 1.125rem 1.25rem; }
.plots-form { display: grid; gap: 0.75rem; align-items: end; }
@media (min-width: 900px) {
  .plots-form { grid-template-columns: 1.2fr 5rem 1fr 6.5rem 6.5rem auto; }
}
.plots-form__submit { display: inline-flex; align-items: center; gap: 0.4rem; white-space: nowrap; }
.plots-optional { font-weight: 500; text-transform: none; letter-spacing: 0; color: var(--jt-sage-muted); font-size: 0.6rem; }
.plots-error { margin: 0.75rem 0 0; font-size: 0.8rem; color: #dc2626; }
.plots-history { margin-top: 1rem; padding: 1.125rem 0 0; }
.plots-history__head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 1.25rem 0.875rem; border-bottom: 1px solid var(--jt-border);
}
.plots-history__head h2 { margin: 0; font-size: 0.9rem; font-weight: 700; color: var(--jt-green-dark); }
.plots-history__link { font-size: 0.72rem; font-weight: 600; color: var(--jt-green); text-decoration: none; }
.plots-history__link:hover { text-decoration: underline; }
.plots-loading { padding: 1.5rem 1.25rem; font-size: 0.85rem; color: var(--jt-sage); }
.plots-empty { margin: 1rem 1.25rem 1.25rem; padding: 1.5rem 1rem; }
.plots-table-wrap { overflow-x: auto; }
.plots-table { width: 100%; font-size: 0.8125rem; }
.plots-table th { padding: 0.6rem 1.25rem; background: var(--jt-surface); }
.plots-table td { padding: 0.7rem 1.25rem; border-bottom: 1px solid #f0f4f2; vertical-align: middle; }
.plots-table__name { font-weight: 600; color: var(--jt-green-dark); }
.plots-table__sub { display: block; margin-top: 0.15rem; font-size: 0.72rem; font-weight: 500; color: var(--jt-sage-muted); }
.plots-table__muted { color: var(--jt-sage); max-width: 12rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.plots-table__health { font-variant-numeric: tabular-nums; font-size: 0.78rem; }
.plots-table__health .ok { color: #1b7a3d; }
.plots-table__health .watch { color: #d97706; }
.plots-table__health .risk { color: #dc2626; }
</style>
