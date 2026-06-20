<template>
  <div class="admin-page visits-page">
    <PageHeader title="Field Visits" subtitle="Steward visits and sync status" :icon="MapPin" icon-tone="teal" />

    <div v-if="!loading" class="visits-stats">
      <div class="visits-stat"><span class="visits-stat__value">{{ pagination.total }}</span><span class="visits-stat__label">Total</span></div>
      <div class="visits-stat"><span class="visits-stat__value visits-stat__value--ok">{{ syncedCount }}</span><span class="visits-stat__label">Synced</span></div>
      <div class="visits-stat"><span class="visits-stat__value visits-stat__value--pending">{{ pendingCount }}</span><span class="visits-stat__label">Pending</span></div>
    </div>

    <section class="admin-card visits-table-card">
      <div class="visits-table-card__head">
        <span v-if="!loading" class="visits-table-card__count">{{ pagination.total }} visits</span>
      </div>

      <p v-if="loading" class="visits-loading">Loading…</p>
      <p v-else-if="visits.length === 0" class="visits-empty">No field visits yet.</p>
      <div v-else class="visits-table-wrap">
        <table class="admin-table visits-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Steward</th>
              <th>Plot · Tree</th>
              <th>Owners</th>
              <th>GPS</th>
              <th>Score</th>
              <th>Photos</th>
              <th>Sync</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="visit in visits" :key="visit.id">
              <td class="visits-table__muted">{{ formatDate(visit.visitedAt) }}</td>
              <td>
                <div class="visits-table__steward">
                  <img v-if="stewardPhoto(visit.stewardPhoto)" :src="stewardPhoto(visit.stewardPhoto)!" alt="" class="visits-table__avatar" />
                  <span v-else class="visits-table__avatar visits-table__avatar--ph">{{ visit.steward.slice(0, 1) }}</span>
                  <span>{{ visit.steward }}</span>
                </div>
              </td>
              <td>
                {{ visit.plot }}
                <span class="visits-table__sub">{{ visit.tree ?? "Plot visit" }}</span>
              </td>
              <td class="visits-table__muted">{{ formatOwners(visit.plotOwners) }}</td>
              <td class="visits-table__mono">
                {{ visit.lat.toFixed(4) }}, {{ visit.lng.toFixed(4) }}
                <span v-if="visit.accuracyM != null" class="visits-table__sub">±{{ visit.accuracyM }}m</span>
              </td>
              <td>{{ visit.healthScore != null ? `${visit.healthScore}/10` : "—" }}</td>
              <td>
                <a
                  v-if="visit.photos[0]"
                  :href="mediaUrl(visit.photos[0]) ?? '#'"
                  target="_blank"
                  rel="noopener"
                  class="visits-table__photos"
                >
                  {{ visit.photoCount }}
                </a>
                <span v-else class="visits-table__muted">0</span>
              </td>
              <td>
                <StatusBadge :label="visit.syncStatus" :tone="visit.syncStatus === 'SYNCED' ? 'green' : 'amber'" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <nav v-if="!loading && pagination.totalPages > 1" class="visits-pagination" aria-label="Visits pagination">
        <button type="button" class="visits-pagination__btn" :disabled="pagination.page <= 1" @click="goToPage(pagination.page - 1)">
          <ChevronLeft :size="16" /> Prev
        </button>
        <span class="visits-pagination__info">{{ rangeStart }}–{{ rangeEnd }} of {{ pagination.total }}</span>
        <button type="button" class="visits-pagination__btn" :disabled="pagination.page >= pagination.totalPages" @click="goToPage(pagination.page + 1)">
          Next <ChevronRight :size="16" />
        </button>
      </nav>
      <p v-if="error" class="visits-error">{{ error }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { api, type AdminVisit, type PaginationMeta, type PlotParty } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";
import { mediaUrl } from "@/lib/media";

const PAGE_SIZE = 10;
const visits = ref<AdminVisit[]>([]);
const currentPage = ref(1);
const pagination = ref<PaginationMeta>({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
const loading = ref(true);
const error = ref("");

const syncedCount = computed(() => visits.value.filter((v) => v.syncStatus === "SYNCED").length);
const pendingCount = computed(() => visits.value.filter((v) => v.syncStatus !== "SYNCED").length);
const rangeStart = computed(() => (pagination.value.total === 0 ? 0 : (pagination.value.page - 1) * pagination.value.pageSize + 1));
const rangeEnd = computed(() => Math.min(pagination.value.page * pagination.value.pageSize, pagination.value.total));

function stewardPhoto(url: string | null) {
  return mediaUrl(url);
}

function formatOwners(owners: PlotParty[]) {
  if (!owners.length) return "—";
  const text = owners.map((o) => o.fullName).join(", ");
  return text.length > 28 ? `${text.slice(0, 25)}…` : text;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function goToPage(page: number) {
  if (page < 1 || page > pagination.value.totalPages) return;
  currentPage.value = page;
  loadVisits();
}

async function loadVisits() {
  const token = getAdminToken();
  if (!token) return;
  const data = await api.getVisits(token, { page: currentPage.value, limit: PAGE_SIZE });
  visits.value = data.visits;
  pagination.value = data.pagination;
  currentPage.value = data.pagination.page;
}

onMounted(async () => {
  const token = getAdminToken();
  if (!token) return;
  try {
    await loadVisits();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load visits";
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.visits-stats { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 1.25rem; }
.visits-stat {
  display: flex; align-items: baseline; gap: 0.4rem;
  padding: 0.45rem 0.85rem; border-radius: 999px;
  background: white; border: 1px solid var(--jt-border); box-shadow: var(--jt-shadow);
}
.visits-stat__value { font-size: 0.9rem; font-weight: 700; color: var(--jt-green-dark); }
.visits-stat__value--ok { color: #1b7a3d; }
.visits-stat__value--pending { color: #d97706; }
.visits-stat__label { font-size: 0.7rem; font-weight: 600; color: var(--jt-sage-muted); text-transform: uppercase; letter-spacing: 0.06em; }
.visits-table-card { margin-top: 1rem; padding: 0 0 1rem; }
.visits-table-card__head { padding: 0.875rem 1.25rem 0; }
.visits-table-card__count { font-size: 0.72rem; font-weight: 600; color: var(--jt-sage-muted); }
.visits-loading, .visits-empty { padding: 1.25rem; font-size: 0.85rem; color: var(--jt-sage); }
.visits-table-wrap { overflow-x: auto; }
.visits-table { width: 100%; font-size: 0.8125rem; }
.visits-table th { padding: 0.6rem 1.25rem; background: var(--jt-surface); }
.visits-table td { padding: 0.7rem 1.25rem; border-bottom: 1px solid #f0f4f2; vertical-align: middle; }
.visits-table__steward { display: flex; align-items: center; gap: 0.45rem; font-weight: 600; color: var(--jt-green-dark); }
.visits-table__avatar { width: 1.5rem; height: 1.5rem; border-radius: 999px; object-fit: cover; }
.visits-table__avatar--ph {
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--jt-surface); color: var(--jt-green); font-size: 0.7rem; font-weight: 700;
}
.visits-table__sub { display: block; margin-top: 0.15rem; font-size: 0.72rem; color: var(--jt-sage-muted); }
.visits-table__muted { color: var(--jt-sage); max-width: 10rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.visits-table__mono { font-family: ui-monospace, monospace; font-size: 0.75rem; color: var(--jt-sage); }
.visits-table__photos { font-weight: 600; color: var(--jt-green); text-decoration: none; }
.visits-table__photos:hover { text-decoration: underline; }
.visits-pagination {
  display: flex; align-items: center; justify-content: center; gap: 0.75rem;
  padding: 0.75rem 1.25rem 0;
}
.visits-pagination__btn {
  display: inline-flex; align-items: center; gap: 0.25rem;
  padding: 0.35rem 0.65rem; border: 1px solid var(--jt-border); border-radius: 0.5rem;
  background: white; font-size: 0.78rem; font-weight: 600; color: var(--jt-green);
}
.visits-pagination__btn:disabled { opacity: 0.4; cursor: not-allowed; }
.visits-pagination__info { font-size: 0.72rem; color: var(--jt-sage-muted); }
.visits-error { padding: 0 1.25rem; font-size: 0.8rem; color: #dc2626; }
</style>
