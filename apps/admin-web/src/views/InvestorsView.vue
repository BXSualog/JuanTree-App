<template>
  <div class="admin-page investors-page">
    <PageHeader
      title="Investor Codes"
      subtitle="Email-bound codes for new investors"
      :icon="Ticket"
      icon-tone="amber"
    />

    <div v-if="!loading" class="investors-stats">
      <div class="investors-stat">
        <span class="investors-stat__value">{{ invites.length }}</span>
        <span class="investors-stat__label">Total</span>
      </div>
      <div class="investors-stat">
        <span class="investors-stat__value">{{ pendingCount }}</span>
        <span class="investors-stat__label">Pending</span>
      </div>
      <div class="investors-stat">
        <span class="investors-stat__value">{{ redeemedCount }}</span>
        <span class="investors-stat__label">Redeemed</span>
      </div>
    </div>

    <section class="admin-card investors-form-card">
      <form class="investors-form" @submit.prevent="handleCreate">
        <div class="investors-form__field">
          <label class="admin-label" for="inv-email">Email</label>
          <input
            id="inv-email"
            v-model="email"
            type="email"
            required
            class="admin-field"
            placeholder="investor@example.com"
          />
        </div>
        <div class="investors-form__field investors-form__field--label">
          <label class="admin-label" for="inv-label">Label <span class="investors-optional">optional</span></label>
          <input
            id="inv-label"
            v-model="label"
            type="text"
            class="admin-field"
            placeholder="Laguna Plot A"
          />
        </div>
        <button type="submit" :disabled="creating" class="admin-btn-primary investors-form__submit">
          <Ticket :size="15" />
          {{ creating ? "Generating…" : "Generate" }}
        </button>
      </form>

      <p class="investors-hint">
        Investor must register with this exact email, then redeem in Plant Doctor.
      </p>

      <div v-if="createdCode" class="investors-success">
        <div class="investors-success__code-wrap">
          <CheckCircle2 :size="16" class="investors-success__icon" />
          <code class="investors-success__code">{{ createdCode }}</code>
        </div>
        <button type="button" class="investors-success__copy" @click="copyCode(createdCode)">
          <Copy :size="14" />
          {{ copiedCode === createdCode ? "Copied" : "Copy" }}
        </button>
        <button type="button" class="investors-success__dismiss" aria-label="Dismiss" @click="createdCode = null">
          <X :size="14" />
        </button>
      </div>

      <p v-if="error" class="investors-error">{{ error }}</p>
    </section>

    <section class="admin-card investors-history">
      <div class="investors-history__head">
        <h2>History</h2>
        <span v-if="!loading" class="investors-history__count">{{ invites.length }} codes</span>
      </div>

      <p v-if="loading" class="investors-loading">Loading…</p>

      <div v-else-if="invites.length === 0" class="empty-state investors-empty">
        <div class="empty-state__icon">
          <Ticket :size="20" />
        </div>
        <p class="empty-state__text">No codes yet. Generate one above.</p>
      </div>

      <div v-else class="investors-table-wrap">
        <table class="admin-table investors-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Code</th>
              <th>Status</th>
              <th>Created</th>
              <th>Redeemed</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="invite in invites" :key="invite.id">
              <td class="investors-table__email">{{ invite.assignedEmail }}</td>
              <td>
                <div class="investors-table__code-cell">
                  <code>{{ invite.code }}</code>
                  <button type="button" class="investors-table__copy" title="Copy code" @click="copyCode(invite.code)">
                    <Copy :size="12" />
                  </button>
                </div>
              </td>
              <td>
                <StatusBadge
                  :label="invite.status"
                  :tone="invite.status === 'REDEEMED' ? 'green' : invite.status === 'EXPIRED' ? 'gray' : 'amber'"
                />
              </td>
              <td class="investors-table__muted">{{ formatDate(invite.createdAt) }}</td>
              <td class="investors-table__muted">
                {{ invite.redeemedBy?.fullName ?? "—" }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { CheckCircle2, Copy, Ticket, X } from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { createInvestorInvite, getInvestorInvites, type InvestorInvite } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";

const invites = ref<InvestorInvite[]>([]);
const email = ref("");
const label = ref("");
const createdCode = ref<string | null>(null);
const copiedCode = ref<string | null>(null);
const loading = ref(true);
const creating = ref(false);
const error = ref("");

const pendingCount = computed(() => invites.value.filter((i) => i.status === "PENDING").length);
const redeemedCount = computed(() => invites.value.filter((i) => i.status === "REDEEMED").length);

async function loadInvites() {
  const token = getAdminToken();
  if (!token) return;
  const data = await getInvestorInvites(token);
  invites.value = data.invites;
}

async function handleCreate() {
  error.value = "";
  createdCode.value = null;
  const token = getAdminToken();
  if (!token) return;
  creating.value = true;
  try {
    const data = await createInvestorInvite(token, email.value.trim(), label.value.trim() || undefined);
    createdCode.value = data.invite.code;
    email.value = "";
    label.value = "";
    await loadInvites();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to create code";
  } finally {
    creating.value = false;
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

async function copyCode(code: string) {
  try {
    await navigator.clipboard.writeText(code);
    copiedCode.value = code;
    setTimeout(() => {
      if (copiedCode.value === code) copiedCode.value = null;
    }, 2000);
  } catch {
    // ignore
  }
}

onMounted(async () => {
  try {
    await loadInvites();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load invites";
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.investors-stats {
  display: flex;
  gap: 0.75rem;
  margin-top: 1.25rem;
}
.investors-stat {
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
  padding: 0.45rem 0.85rem;
  border-radius: 999px;
  background: white;
  border: 1px solid var(--jt-border);
  box-shadow: var(--jt-shadow);
}
.investors-stat__value {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--jt-green-dark);
}
.investors-stat__label {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--jt-sage-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.investors-form-card {
  margin-top: 1rem;
  padding: 1.125rem 1.25rem;
}
.investors-form {
  display: grid;
  gap: 0.75rem;
  align-items: end;
}
@media (min-width: 768px) {
  .investors-form {
    grid-template-columns: 1fr 10rem auto;
  }
}
@media (min-width: 1024px) {
  .investors-form {
    grid-template-columns: 1.4fr 1fr auto;
  }
}
.investors-form__submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  white-space: nowrap;
  padding: 0.8rem 1.1rem;
}
.investors-optional {
  font-weight: 500;
  text-transform: none;
  letter-spacing: 0;
  color: var(--jt-sage-muted);
  font-size: 0.6rem;
}
.investors-hint {
  margin: 0.75rem 0 0;
  font-size: 0.75rem;
  color: var(--jt-sage-muted);
  line-height: 1.4;
}

.investors-success {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.875rem;
  padding: 0.65rem 0.75rem;
  border-radius: 0.65rem;
  background: linear-gradient(135deg, #ecfdf3, #d8f3dc);
  border: 1px solid #b7e4c7;
}
.investors-success__code-wrap {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex: 1;
  min-width: 0;
}
.investors-success__icon {
  color: var(--jt-green);
  flex-shrink: 0;
}
.investors-success__code {
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--jt-green-dark);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.investors-success__copy {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.35rem 0.65rem;
  border-radius: 0.5rem;
  border: 1px solid var(--jt-border-strong);
  background: white;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--jt-green);
  cursor: pointer;
  flex-shrink: 0;
}
.investors-success__copy:hover {
  background: var(--jt-surface);
}
.investors-success__dismiss {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  border: none;
  border-radius: 0.4rem;
  background: transparent;
  color: var(--jt-sage-muted);
  cursor: pointer;
  flex-shrink: 0;
}
.investors-success__dismiss:hover {
  background: rgba(0, 0, 0, 0.05);
  color: var(--jt-green-dark);
}

.investors-error {
  margin: 0.75rem 0 0;
  font-size: 0.8rem;
  color: #dc2626;
}

.investors-history {
  margin-top: 1rem;
  padding: 1.125rem 0 0;
}
.investors-history__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1.25rem 0.875rem;
  border-bottom: 1px solid var(--jt-border);
}
.investors-history__head h2 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--jt-green-dark);
}
.investors-history__count {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--jt-sage-muted);
}

.investors-loading {
  padding: 1.5rem 1.25rem;
  font-size: 0.85rem;
  color: var(--jt-sage);
}
.investors-empty {
  margin: 1rem 1.25rem 1.25rem;
  padding: 1.5rem 1rem;
}

.investors-table-wrap {
  overflow-x: auto;
}
.investors-table {
  width: 100%;
  font-size: 0.8125rem;
}
.investors-table th {
  padding: 0.6rem 1.25rem;
  background: var(--jt-surface);
}
.investors-table td {
  padding: 0.7rem 1.25rem;
  border-bottom: 1px solid #f0f4f2;
  vertical-align: middle;
}
.investors-table__email {
  font-weight: 600;
  color: var(--jt-green-dark);
  max-width: 14rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.investors-table__code-cell {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}
.investors-table__code-cell code {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--jt-green);
  background: var(--jt-surface);
  padding: 0.2rem 0.45rem;
  border-radius: 0.35rem;
}
.investors-table__copy {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border: none;
  border-radius: 0.35rem;
  background: transparent;
  color: var(--jt-sage-muted);
  cursor: pointer;
}
.investors-table__copy:hover {
  background: var(--jt-surface);
  color: var(--jt-green);
}
.investors-table__muted {
  color: var(--jt-sage);
  white-space: nowrap;
}
</style>
