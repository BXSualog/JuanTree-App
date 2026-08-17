<template>
  <div class="admin-page trees-page">
    <PageHeader title="Trees & Health" subtitle="Inventory and plot ownership" :icon="TreeDeciduous" icon-tone="green" />

    <div v-if="!loading" class="trees-stats">
      <div class="trees-stat"><span class="trees-stat__value trees-stat__value--ok">{{ healthTotals.healthy }}</span><span class="trees-stat__label">Healthy</span></div>
      <div class="trees-stat"><span class="trees-stat__value trees-stat__value--watch">{{ healthTotals.monitoring }}</span><span class="trees-stat__label">Due Care</span></div>
      <div class="trees-stat"><span class="trees-stat__value trees-stat__value--risk">{{ healthTotals.atRisk }}</span><span class="trees-stat__label">Intensive Care</span></div>
      <div class="trees-stat"><span class="trees-stat__value">{{ pagination.total }}</span><span class="trees-stat__label">Trees</span></div>
    </div>

    <section class="admin-card trees-toolbar">
      <select v-model="plotFilter" class="admin-field trees-toolbar__plot" @change="reload">
        <option value="">All plots</option>
        <option v-for="plot in plots" :key="plot.id" :value="plot.id">{{ plot.name }}</option>
      </select>
      <div class="trees-toolbar__filters">
        <button
          v-for="s in statusFilters"
          :key="s.value"
          type="button"
          class="admin-filter-chip"
          :class="{ active: statusFilter === s.value }"
          @click="setStatus(s.value)"
        >
          {{ s.label }}
        </button>
      </div>
    </section>

    <section class="admin-card trees-table-card">
      <p v-if="loading" class="trees-loading">Loading…</p>
      <p v-else-if="trees.length === 0" class="trees-empty">No trees match filters.</p>
      <div v-else class="trees-table-wrap">
        <table class="admin-table trees-table">
          <thead>
            <tr>
              <th>Tree</th>
              <th>Plot</th>
              <th>Status</th>
              <th>Owners</th>
              <th>Last update</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tree in trees" :key="tree.id">
              <td>
                <code class="trees-table__tag">{{ tree.tag }}</code>
                <span class="trees-table__species">{{ tree.species }}</span>
              </td>
              <td>{{ tree.plot }}</td>
              <td><StatusBadge :label="getTreeStatusLabel(tree.status)" :tone="treeStatusTone(tree.status)" /></td>
              <td class="trees-table__muted">{{ formatOwners(tree.owners) }}</td>
              <td class="trees-table__muted">
                {{ tree.updatedBy ?? "—" }}
                <span v-if="tree.lastMeasuredAt" class="trees-table__date">· {{ formatDate(tree.lastMeasuredAt) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <nav v-if="!loading && pagination.totalPages > 1" class="trees-pagination" aria-label="Trees pagination">
        <button type="button" class="trees-pagination__btn" :disabled="pagination.page <= 1" @click="goToPage(pagination.page - 1)">
          <ChevronLeft :size="16" /> Prev
        </button>
        <span class="trees-pagination__info">{{ rangeStart }}–{{ rangeEnd }} of {{ pagination.total }}</span>
        <button type="button" class="trees-pagination__btn" :disabled="pagination.page >= pagination.totalPages" @click="goToPage(pagination.page + 1)">
          Next <ChevronRight :size="16" />
        </button>
      </nav>
      <p v-if="error" class="trees-error">{{ error }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ChevronLeft, ChevronRight, TreeDeciduous } from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { api, type AdminPlot, type AdminTree, type PaginationMeta, type PlotParty } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";
import { getTreeStatusLabel } from "@/lib/labels";

const PAGE_SIZE = 10;
const trees = ref<AdminTree[]>([]);
const plots = ref<AdminPlot[]>([]);
const plotFilter = ref("");
const statusFilter = ref("");
const currentPage = ref(1);
const pagination = ref<PaginationMeta>({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
const loading = ref(true);
const error = ref("");

const statusFilters = [
  { value: "", label: "All" },
  { value: "HEALTHY", label: "Healthy" },
  { value: "MONITORING", label: "Due Care" },
  { value: "AT_RISK", label: "Intensive Care" },
  { value: "DEAD", label: "Dead" },
];

const healthTotals = computed(() => {
  let healthy = 0;
  let monitoring = 0;
  let atRisk = 0;
  for (const p of plots.value) {
    healthy += p.healthyCount;
    monitoring += p.monitoringCount;
    atRisk += p.atRiskCount;
  }
  return { healthy, monitoring, atRisk };
});

const rangeStart = computed(() => (pagination.value.total === 0 ? 0 : (pagination.value.page - 1) * pagination.value.pageSize + 1));
const rangeEnd = computed(() => Math.min(pagination.value.page * pagination.value.pageSize, pagination.value.total));

function formatOwners(owners: PlotParty[]) {
  if (!owners.length) return "—";
  const text = owners.map((o) => o.fullName).join(", ");
  return text.length > 32 ? `${text.slice(0, 29)}…` : text;
}

function treeStatusTone(status: string) {
  if (status === "HEALTHY") return "green";
  if (status === "MONITORING") return "amber";
  if (status === "AT_RISK") return "red";
  return "gray";
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function setStatus(value: string) {
  statusFilter.value = value;
  currentPage.value = 1;
  loadTrees();
}

function goToPage(page: number) {
  if (page < 1 || page > pagination.value.totalPages) return;
  currentPage.value = page;
  loadTrees();
}

function reload() {
  currentPage.value = 1;
  loadTrees();
}

async function loadTrees() {
  const token = getAdminToken();
  if (!token) return;
  const data = await api.getTrees(token, {
    plotId: plotFilter.value || undefined,
    status: statusFilter.value || undefined,
    page: currentPage.value,
    limit: PAGE_SIZE,
  });
  trees.value = data.trees;
  pagination.value = data.pagination;
  currentPage.value = data.pagination.page;
}

onMounted(async () => {
  const token = getAdminToken();
  if (!token) return;
  try {
    plots.value = (await api.getPlots(token)).plots;
    await loadTrees();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load trees";
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.trees-stats { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 1.25rem; }
.trees-stat {
  display: flex; align-items: baseline; gap: 0.4rem;
  padding: 0.45rem 0.85rem; border-radius: 999px;
  background: white; border: 1px solid var(--jt-border); box-shadow: var(--jt-shadow);
}
.trees-stat__value { font-size: 0.9rem; font-weight: 700; color: var(--jt-green-dark); }
.trees-stat__value--ok { color: #1b7a3d; }
.trees-stat__value--watch { color: #d97706; }
.trees-stat__value--risk { color: #dc2626; }
.trees-stat__label { font-size: 0.7rem; font-weight: 600; color: var(--jt-sage-muted); text-transform: uppercase; letter-spacing: 0.06em; }
.trees-toolbar {
  margin-top: 1rem;
  padding: 0.875rem var(--jt-table-pad-x);
  display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center;
}
.trees-toolbar__plot { flex: 1; min-width: 10rem; max-width: 14rem; }
.trees-toolbar__filters { display: flex; flex-wrap: wrap; gap: 0.35rem; }
.trees-table-card { margin-top: 1rem; padding: 0; overflow: hidden; }
.trees-loading, .trees-empty { padding: var(--jt-table-pad-y) var(--jt-table-pad-x) 1.25rem; font-size: 0.85rem; color: var(--jt-sage); }
.trees-table-wrap { overflow-x: auto; }
.trees-table__tag { font-size: 0.75rem; font-weight: 700; color: var(--jt-green); background: var(--jt-surface); padding: 0.15rem 0.4rem; border-radius: 0.35rem; }
.trees-table__species { display: block; margin-top: 0.2rem; font-size: 0.72rem; color: var(--jt-sage-muted); }
.trees-table__muted { color: var(--jt-sage); max-width: 14rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trees-table__date { color: var(--jt-sage-muted); }
.trees-pagination {
  display: flex; align-items: center; justify-content: center; gap: 0.75rem;
  padding: 0.75rem var(--jt-table-pad-x);
  border-top: 1px solid var(--jt-border);
}
.trees-pagination__btn {
  display: inline-flex; align-items: center; gap: 0.25rem;
  padding: 0.35rem 0.65rem; border: 1px solid var(--jt-border); border-radius: 0.5rem;
  background: white; font-size: 0.78rem; font-weight: 600; color: var(--jt-green);
}
.trees-pagination__btn:disabled { opacity: 0.4; cursor: not-allowed; }
.trees-pagination__info { font-size: 0.72rem; color: var(--jt-sage-muted); }
.trees-error { padding: 0 var(--jt-table-pad-x) 1rem; font-size: 0.8rem; color: #dc2626; }
</style>
