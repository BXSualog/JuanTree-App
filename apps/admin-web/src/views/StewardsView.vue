<template>
  <div class="admin-page stewards-page">
    <PageHeader title="Stewards" subtitle="Create field steward accounts" :icon="UserCog" icon-tone="teal" />

    <section class="admin-card stewards-form-card">
      <form class="stewards-form" @submit.prevent="handleCreate">
        <label class="stewards-photo">
          <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" @change="onPhotoSelect" />
          <span v-if="photoPreview" class="stewards-photo__preview">
            <img :src="photoPreview" alt="Steward photo preview" />
          </span>
          <span v-else class="stewards-photo__placeholder">
            <Camera :size="18" />
          </span>
          <span class="stewards-photo__text">{{ photoPreview ? "Change photo" : "Add photo" }}</span>
        </label>

        <div class="stewards-form__fields">
          <div class="stewards-form__row">
            <div>
              <label class="admin-label" for="st-name">Name</label>
              <input id="st-name" v-model="fullName" required class="admin-field" placeholder="Maria Steward" />
            </div>
            <div>
              <label class="admin-label" for="st-email">Email</label>
              <input id="st-email" v-model="email" type="email" required class="admin-field" placeholder="maria@example.com" />
            </div>
          </div>
          <div class="stewards-form__row">
            <div>
              <label class="admin-label" for="st-pass">Password</label>
              <input id="st-pass" v-model="password" type="text" required minlength="8" class="admin-field" placeholder="Min. 8 chars" />
            </div>
            <div>
              <label class="admin-label" for="st-phone">Phone <span class="stewards-optional">optional</span></label>
              <input id="st-phone" v-model="phone" class="admin-field" placeholder="+63..." />
            </div>
          </div>
        </div>

        <button type="submit" :disabled="creating" class="admin-btn-primary stewards-form__submit">
          <UserPlus :size="15" />
          {{ creating ? "Creating…" : "Create" }}
        </button>
      </form>

      <p class="stewards-hint">Share email + password so the steward can log in on mobile.</p>

      <div v-if="createdAccount" class="stewards-success">
        <CheckCircle2 :size="16" />
        <div class="stewards-success__body">
          <strong>{{ createdAccount.fullName }}</strong> created —
          <span class="font-mono">{{ createdAccount.email }}</span> /
          <span class="font-mono">{{ createdPassword }}</span>
        </div>
        <button type="button" class="stewards-success__dismiss" @click="clearSuccess">
          <X :size="14" />
        </button>
      </div>

      <p v-if="error" class="stewards-error">{{ error }}</p>
    </section>

    <section class="admin-card stewards-table-card">
      <div class="stewards-table-card__head">
        <h2>Accounts</h2>
        <span v-if="!loading">{{ pagination.total }} steward{{ pagination.total === 1 ? "" : "s" }}</span>
      </div>

      <p v-if="loading" class="stewards-loading">Loading…</p>
      <div v-else-if="stewards.length === 0" class="empty-state stewards-empty">
        <div class="empty-state__icon"><UserCog :size="20" /></div>
        <p class="empty-state__text">No stewards yet.</p>
      </div>

      <div v-else class="stewards-table-wrap">
        <table class="admin-table stewards-table">
          <thead>
            <tr>
              <th>Steward</th>
              <th>Status</th>
              <th>Plots</th>
              <th>Last visit</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="steward in stewards" :key="steward.id">
              <td>
                <div class="stewards-table__person">
                  <img
                    v-if="avatarUrl(steward.profileImageUrl)"
                    :src="avatarUrl(steward.profileImageUrl)!"
                    :alt="steward.fullName"
                    class="stewards-table__avatar"
                  />
                  <span v-else class="stewards-table__avatar stewards-table__avatar--fallback">
                    {{ initials(steward.fullName) }}
                  </span>
                  <div>
                    <p class="stewards-table__name">{{ steward.fullName }}</p>
                    <p class="stewards-table__email">{{ steward.email }}</p>
                  </div>
                </div>
              </td>
              <td>
                <StatusBadge :label="steward.status" :tone="steward.status === 'ACTIVE' ? 'green' : 'gray'" />
              </td>
              <td class="stewards-table__muted">
                {{ steward.plotsAssigned.length ? steward.plotsAssigned.map((p) => p.name).join(", ") : "—" }}
              </td>
              <td class="stewards-table__muted">{{ steward.lastVisitAt ? formatDate(steward.lastVisitAt) : "—" }}</td>
              <td class="stewards-table__muted">{{ formatDate(steward.createdAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <nav v-if="!loading && pagination.totalPages > 1" class="stewards-pagination">
        <button type="button" class="stewards-pagination__btn" :disabled="pagination.page <= 1" @click="goToPage(pagination.page - 1)">
          <ChevronLeft :size="16" /> Prev
        </button>
        <span class="stewards-pagination__info">Page {{ pagination.page }} of {{ pagination.totalPages }}</span>
        <button
          type="button"
          class="stewards-pagination__btn"
          :disabled="pagination.page >= pagination.totalPages"
          @click="goToPage(pagination.page + 1)"
        >
          Next <ChevronRight :size="16" />
        </button>
      </nav>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Camera, CheckCircle2, ChevronLeft, ChevronRight, UserCog, UserPlus, X } from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { api, type PaginationMeta, type StewardAccount } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";
import { mediaUrl, readImageFile } from "@/lib/media";

const PAGE_SIZE = 10;

const stewards = ref<StewardAccount[]>([]);
const pagination = ref<PaginationMeta>({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
const fullName = ref("");
const email = ref("");
const password = ref("");
const phone = ref("");
const photoDataUrl = ref<string | undefined>(undefined);
const photoPreview = ref<string | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const createdAccount = ref<StewardAccount | null>(null);
const createdPassword = ref("");
const currentPage = ref(1);
const loading = ref(true);
const creating = ref(false);
const error = ref("");

function avatarUrl(url: string | null) {
  return mediaUrl(url);
}

function initials(name: string) {
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

async function onPhotoSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  error.value = "";
  try {
    const dataUrl = await readImageFile(file);
    photoDataUrl.value = dataUrl;
    photoPreview.value = dataUrl;
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Invalid image";
    photoDataUrl.value = undefined;
    photoPreview.value = null;
    if (fileInput.value) fileInput.value.value = "";
  }
}

function clearPhoto() {
  photoDataUrl.value = undefined;
  photoPreview.value = null;
  if (fileInput.value) fileInput.value.value = "";
}

function clearSuccess() {
  createdAccount.value = null;
  createdPassword.value = "";
}

function goToPage(page: number) {
  if (page < 1 || page > pagination.value.totalPages) return;
  currentPage.value = page;
  loadStewards();
}

async function loadStewards() {
  const token = getAdminToken();
  if (!token) return;
  loading.value = true;
  try {
    const data = await api.getStewards(token, { page: currentPage.value, limit: PAGE_SIZE });
    stewards.value = data.stewards;
    pagination.value = data.pagination;
    currentPage.value = data.pagination.page;
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load stewards";
  } finally {
    loading.value = false;
  }
}

async function handleCreate() {
  error.value = "";
  clearSuccess();
  const token = getAdminToken();
  if (!token) return;
  creating.value = true;
  const tempPassword = password.value;
  try {
    const data = await api.createStewardAccount(token, {
      fullName: fullName.value.trim(),
      email: email.value.trim(),
      password: tempPassword,
      phone: phone.value.trim() || undefined,
      profileImage: photoDataUrl.value,
    });
    createdAccount.value = data.steward;
    createdPassword.value = tempPassword;
    fullName.value = "";
    email.value = "";
    password.value = "";
    phone.value = "";
    clearPhoto();
    currentPage.value = 1;
    await loadStewards();
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to create steward";
  } finally {
    creating.value = false;
  }
}

onMounted(loadStewards);
</script>

<style scoped>
.stewards-form-card {
  margin-top: 1.25rem;
  padding: 1rem 1.25rem;
}
.stewards-form {
  display: grid;
  gap: 0.875rem;
  align-items: start;
}
@media (min-width: 768px) {
  .stewards-form {
    grid-template-columns: auto 1fr auto;
    gap: 1rem;
    align-items: end;
  }
}

.stewards-photo {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  cursor: pointer;
  flex-shrink: 0;
}
.stewards-photo__preview,
.stewards-photo__placeholder {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 0.75rem;
  overflow: hidden;
  border: 2px solid var(--jt-border);
  background: var(--jt-surface);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--jt-sage-muted);
  transition: border-color 0.2s;
}
.stewards-photo:hover .stewards-photo__preview,
.stewards-photo:hover .stewards-photo__placeholder {
  border-color: var(--jt-green-bright);
}
.stewards-photo__preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.stewards-photo__text {
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--jt-green);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}

.stewards-form__fields {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  min-width: 0;
}
.stewards-form__row {
  display: grid;
  gap: 0.65rem;
}
@media (min-width: 640px) {
  .stewards-form__row {
    grid-template-columns: 1fr 1fr;
  }
}
.stewards-form__submit {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  white-space: nowrap;
  padding: 0.8rem 1rem;
}
.stewards-optional {
  font-weight: 500;
  text-transform: none;
  letter-spacing: 0;
  color: var(--jt-sage-muted);
  font-size: 0.6rem;
}
.stewards-hint {
  margin: 0.75rem 0 0;
  font-size: 0.75rem;
  color: var(--jt-sage-muted);
}

.stewards-success {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.75rem;
  padding: 0.6rem 0.75rem;
  border-radius: 0.65rem;
  background: #ecfdf3;
  border: 1px solid #b7e4c7;
  color: var(--jt-green-dark);
  font-size: 0.8rem;
}
.stewards-success__body {
  flex: 1;
  min-width: 0;
  line-height: 1.4;
}
.stewards-success__dismiss {
  border: none;
  background: transparent;
  color: var(--jt-sage-muted);
  cursor: pointer;
  padding: 0.2rem;
}
.stewards-error {
  margin: 0.75rem 0 0;
  font-size: 0.8rem;
  color: #dc2626;
}

.stewards-table-card {
  margin-top: 1rem;
  padding: 0;
  overflow: hidden;
}
.stewards-table-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--jt-border);
  background: var(--jt-surface);
}
.stewards-table-card__head h2 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--jt-green-dark);
}
.stewards-table-card__head span {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--jt-sage-muted);
}

.stewards-loading {
  padding: 1.5rem 1.25rem;
  font-size: 0.85rem;
  color: var(--jt-sage);
}
.stewards-empty {
  margin: 1rem 1.25rem 1.25rem;
}

.stewards-table-wrap {
  overflow-x: auto;
}
.stewards-table {
  width: 100%;
  font-size: 0.8125rem;
}
.stewards-table th {
  padding: 0.6rem 1.25rem;
}
.stewards-table td {
  padding: 0.7rem 1.25rem;
  border-bottom: 1px solid #f0f4f2;
  vertical-align: middle;
}
.stewards-table__person {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}
.stewards-table__avatar {
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.6rem;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid var(--jt-border);
}
.stewards-table__avatar--fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #e8f5ec, #d8f3dc);
  color: var(--jt-green);
  font-size: 0.7rem;
  font-weight: 700;
}
.stewards-table__name {
  margin: 0;
  font-weight: 600;
  color: var(--jt-green-dark);
  line-height: 1.2;
}
.stewards-table__email {
  margin: 0.1rem 0 0;
  font-size: 0.72rem;
  color: var(--jt-sage-muted);
}
.stewards-table__muted {
  color: var(--jt-sage);
}

.stewards-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 0.875rem 1.25rem;
  border-top: 1px solid var(--jt-border);
}
.stewards-pagination__btn {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.4rem 0.7rem;
  border-radius: 0.5rem;
  border: 1px solid var(--jt-border);
  background: white;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--jt-green);
  cursor: pointer;
}
.stewards-pagination__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.stewards-pagination__info {
  font-size: 0.75rem;
  color: var(--jt-sage-muted);
  font-weight: 600;
}
</style>
