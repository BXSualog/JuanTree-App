<template>
  <div class="admin-page investments-page">
    <PageHeader title="Investments" subtitle="Link investors to plots" :icon="Coins" icon-tone="amber" />

    <div v-if="!loading" class="investments-stats">
      <div class="investments-stat"><span class="investments-stat__value">{{ investments.length }}</span><span class="investments-stat__label">Records</span></div>
      <div class="investments-stat"><span class="investments-stat__value">{{ totalHectares.toFixed(1) }}</span><span class="investments-stat__label">Ha</span></div>
      <div class="investments-stat"><span class="investments-stat__value">{{ uniqueInvestors }}</span><span class="investments-stat__label">Investors</span></div>
    </div>

    <section class="admin-card investments-form-card">
      <form class="investments-form" @submit.prevent="handleCreate">
        <div class="investments-form__field">
          <label class="admin-label" for="inv-investor">Investor</label>
          <select id="inv-investor" v-model="investorId" required class="admin-field">
            <option value="" disabled>Select</option>
            <option v-for="inv in investors" :key="inv.id" :value="inv.id">{{ inv.fullName }}</option>
          </select>
        </div>
        <div class="investments-form__field">
          <label class="admin-label" for="inv-plot">Plot</label>
          <select id="inv-plot" v-model="plotId" required class="admin-field">
            <option value="" disabled>Select</option>
            <option v-for="plot in plots" :key="plot.id" :value="plot.id">{{ plot.name }}</option>
          </select>
        </div>
        <div class="investments-form__field investments-form__field--sm">
          <label class="admin-label" for="inv-ha">Ha</label>
          <input id="inv-ha" v-model.number="hectaresOwned" type="number" step="0.01" min="0.01" required class="admin-field" />
        </div>
        <div class="investments-form__field investments-form__field--sm">
          <label class="admin-label" for="inv-amount">PHP <span class="investments-optional">opt</span></label>
          <input id="inv-amount" v-model.number="amountPaid" type="number" min="0" class="admin-field" />
        </div>
        <button type="submit" :disabled="creating" class="admin-btn-primary investments-form__submit">
          <Coins :size="15" />
          {{ creating ? "Saving…" : "Record" }}
        </button>
      </form>
      <p v-if="error" class="investments-error">{{ error }}</p>
    </section>

    <section class="admin-card investments-history">
      <div class="investments-history__head">
        <h2>History</h2>
        <span v-if="!loading" class="investments-history__count">{{ investments.length }} records</span>
      </div>

      <p v-if="loading" class="investments-loading">Loading…</p>
      <div v-else-if="investments.length === 0" class="empty-state investments-empty">
        <div class="empty-state__icon"><Coins :size="20" /></div>
        <p class="empty-state__text">No investments yet.</p>
      </div>
      <div v-else class="investments-table-wrap">
        <table class="admin-table investments-table">
          <thead>
            <tr>
              <th>Investor</th>
              <th>Plot</th>
              <th>Ownership</th>
              <th>Amount</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="inv in investments" :key="inv.id">
              <td class="investments-table__name">{{ inv.investor.fullName }}</td>
              <td>{{ inv.plot.name }}</td>
              <td>{{ inv.hectaresOwned }} ha <span class="investments-table__pct">({{ ownershipPct(inv) }}%)</span></td>
              <td class="investments-table__muted">{{ inv.amountPaid != null ? `₱${inv.amountPaid.toLocaleString()}` : "—" }}</td>
              <td class="investments-table__muted">{{ formatDate(inv.investedAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { Coins } from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import { api, type AdminInvestment, type AdminPlot } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";

const investments = ref<AdminInvestment[]>([]);
const investors = ref<Array<{ id: string; fullName: string; email: string }>>([]);
const plots = ref<AdminPlot[]>([]);
const investorId = ref("");
const plotId = ref("");
const hectaresOwned = ref(0.5);
const amountPaid = ref<number | undefined>(undefined);
const loading = ref(true);
const creating = ref(false);
const error = ref("");

const totalHectares = computed(() => investments.value.reduce((sum, i) => sum + i.hectaresOwned, 0));
const uniqueInvestors = computed(() => new Set(investments.value.map((i) => i.investor.id)).size);

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function ownershipPct(inv: AdminInvestment) {
  if (!inv.plot.hectares) return 0;
  return Math.round((inv.hectaresOwned / inv.plot.hectares) * 1000) / 10;
}

async function loadData() {
  const token = getAdminToken();
  if (!token) return;
  const [invData, plotData, investData] = await Promise.all([
    api.getInvestors(token),
    api.getPlots(token),
    api.getInvestments(token),
  ]);
  investors.value = invData.investors;
  plots.value = plotData.plots;
  investments.value = investData.investments;
}

async function handleCreate() {
  const token = getAdminToken();
  if (!token) return;
  error.value = "";
  creating.value = true;
  try {
    await api.createInvestment(token, {
      investorId: investorId.value,
      plotId: plotId.value,
      hectaresOwned: hectaresOwned.value,
      amountPaid: amountPaid.value,
    });
    investorId.value = "";
    plotId.value = "";
    hectaresOwned.value = 0.5;
    amountPaid.value = undefined;
    investments.value = (await api.getInvestments(token)).investments;
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to record investment";
  } finally {
    creating.value = false;
  }
}

onMounted(async () => {
  try {
    await loadData();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load data";
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.investments-stats { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 1.25rem; }
.investments-stat {
  display: flex; align-items: baseline; gap: 0.4rem;
  padding: 0.45rem 0.85rem; border-radius: 999px;
  background: white; border: 1px solid var(--jt-border); box-shadow: var(--jt-shadow);
}
.investments-stat__value { font-size: 0.9rem; font-weight: 700; color: var(--jt-green-dark); }
.investments-stat__label { font-size: 0.7rem; font-weight: 600; color: var(--jt-sage-muted); text-transform: uppercase; letter-spacing: 0.06em; }
.investments-form-card { margin-top: 1rem; padding: 1.125rem 1.25rem; }
.investments-form { display: grid; gap: 0.75rem; align-items: end; }
@media (min-width: 900px) {
  .investments-form { grid-template-columns: 1.2fr 1.2fr 5rem 5.5rem auto; }
}
.investments-form__submit { display: inline-flex; align-items: center; gap: 0.4rem; white-space: nowrap; }
.investments-optional { font-weight: 500; text-transform: none; letter-spacing: 0; color: var(--jt-sage-muted); font-size: 0.6rem; }
.investments-error { margin: 0.75rem 0 0; font-size: 0.8rem; color: #dc2626; }
.investments-history { margin-top: 1rem; padding: 1.125rem 0 0; }
.investments-history__head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 1.25rem 0.875rem; border-bottom: 1px solid var(--jt-border);
}
.investments-history__head h2 { margin: 0; font-size: 0.9rem; font-weight: 700; color: var(--jt-green-dark); }
.investments-history__count { font-size: 0.72rem; font-weight: 600; color: var(--jt-sage-muted); }
.investments-loading { padding: 1.5rem 1.25rem; font-size: 0.85rem; color: var(--jt-sage); }
.investments-empty { margin: 1rem 1.25rem 1.25rem; padding: 1.5rem 1rem; }
.investments-table-wrap { overflow-x: auto; }
.investments-table { width: 100%; font-size: 0.8125rem; }
.investments-table th { padding: 0.6rem 1.25rem; background: var(--jt-surface); }
.investments-table td { padding: 0.7rem 1.25rem; border-bottom: 1px solid #f0f4f2; vertical-align: middle; }
.investments-table__name { font-weight: 600; color: var(--jt-green-dark); }
.investments-table__pct { color: var(--jt-sage-muted); font-size: 0.75rem; }
.investments-table__muted { color: var(--jt-sage); white-space: nowrap; }
</style>
