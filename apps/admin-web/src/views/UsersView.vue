<template>
  <div class="admin-page users-page">
    <PageHeader
      title="Users"
      subtitle="Search and manage platform accounts by role"
      :icon="Users"
      icon-tone="blue"
    />

    <section class="admin-card users-toolbar">
      <input
        v-model="search"
        type="search"
        class="admin-field users-toolbar__search"
        placeholder="Search by name or email..."
        @input="debouncedLoad"
      />
      <div class="users-toolbar__filters">
        <button
          v-for="role in roles"
          :key="role"
          type="button"
          class="admin-filter-chip"
          :class="{ active: activeRole === role }"
          @click="setRole(role)"
        >
          {{ getUserRoleLabel(role) }}
        </button>
      </div>
    </section>

    <section class="admin-card users-table-card">
      <div class="users-table-card__head">
        <span v-if="!loading" class="users-table-card__count">
          {{ pagination.total }} user{{ pagination.total === 1 ? "" : "s" }}
        </span>
      </div>

      <p v-if="loading" class="users-loading">Loading…</p>
      <p v-else-if="users.length === 0" class="users-empty">No users found.</p>

      <div v-else class="users-table-wrap">
        <table class="admin-table users-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in users" :key="user.id">
              <td class="users-table__name">{{ user.fullName }}</td>
              <td>{{ user.email }}</td>
              <td>
                <StatusBadge :label="getUserRoleLabel(user.role)" :tone="roleTone(user.role)" />
              </td>
              <td>
                <StatusBadge
                  :label="user.status"
                  :tone="user.status === 'ACTIVE' ? 'green' : 'red'"
                />
              </td>
              <td class="users-table__muted">{{ formatDate(user.createdAt) }}</td>
              <td>
                <button
                  v-if="user.role !== 'ADMIN'"
                  type="button"
                  class="admin-btn-secondary users-table__action"
                  :disabled="updatingId === user.id"
                  @click="toggleStatus(user)"
                >
                  {{ user.status === "ACTIVE" ? "Suspend" : "Activate" }}
                </button>
                <span v-else class="users-table__muted">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <nav v-if="!loading && pagination.totalPages > 1" class="users-pagination" aria-label="Users pagination">
        <button
          type="button"
          class="users-pagination__btn"
          :disabled="pagination.page <= 1"
          @click="goToPage(pagination.page - 1)"
        >
          <ChevronLeft :size="16" />
          Prev
        </button>

        <div class="users-pagination__pages">
          <template v-for="pageNum in visiblePages" :key="pageNum">
            <span v-if="pageNum === -1" class="users-pagination__ellipsis">…</span>
            <button
              v-else
              type="button"
              class="users-pagination__page"
              :class="{ 'users-pagination__page--active': pageNum === pagination.page }"
              @click="goToPage(pageNum)"
            >
              {{ pageNum }}
            </button>
          </template>
        </div>

        <button
          type="button"
          class="users-pagination__btn"
          :disabled="pagination.page >= pagination.totalPages"
          @click="goToPage(pagination.page + 1)"
        >
          Next
          <ChevronRight :size="16" />
        </button>
      </nav>

      <p v-if="!loading && pagination.total > 0" class="users-pagination__info">
        Showing {{ rangeStart }}–{{ rangeEnd }} of {{ pagination.total }}
      </p>

      <p v-if="error" class="users-error">{{ error }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ChevronLeft, ChevronRight, Users } from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { api, type AdminUser, type PaginationMeta } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";
import { getUserRoleLabel } from "@/lib/labels";

const PAGE_SIZE = 10;
const roles = ["ALL", "USER", "INVESTOR", "STEWARD", "ADMIN"] as const;

const users = ref<AdminUser[]>([]);
const pagination = ref<PaginationMeta>({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
const search = ref("");
const activeRole = ref<(typeof roles)[number]>("ALL");
const currentPage = ref(1);
const loading = ref(true);
const error = ref("");
const updatingId = ref<string | null>(null);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const rangeStart = computed(() => {
  if (pagination.value.total === 0) return 0;
  return (pagination.value.page - 1) * pagination.value.pageSize + 1;
});

const rangeEnd = computed(() =>
  Math.min(pagination.value.page * pagination.value.pageSize, pagination.value.total),
);

const visiblePages = computed(() => {
  const total = pagination.value.totalPages;
  const current = pagination.value.page;
  const pages: number[] = [];

  if (total <= 5) {
    for (let i = 1; i <= total; i++) pages.push(i);
    return pages;
  }

  pages.push(1);
  if (current > 3) pages.push(-1);

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);

  if (current < total - 2) pages.push(-1);
  pages.push(total);
  return pages;
});

function roleTone(role: string) {
  if (role === "ADMIN") return "blue";
  if (role === "INVESTOR") return "amber";
  if (role === "STEWARD") return "green";
  return "gray";
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function setRole(role: (typeof roles)[number]) {
  activeRole.value = role;
  currentPage.value = 1;
  loadUsers();
}

function debouncedLoad() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    currentPage.value = 1;
    loadUsers();
  }, 300);
}

function goToPage(page: number) {
  if (page < 1 || page > pagination.value.totalPages || page === currentPage.value) return;
  currentPage.value = page;
  loadUsers();
}

async function loadUsers() {
  const token = getAdminToken();
  if (!token) return;
  loading.value = true;
  error.value = "";
  try {
    const data = await api.getUsers(token, {
      role: activeRole.value === "ALL" ? undefined : activeRole.value,
      search: search.value.trim() || undefined,
      page: currentPage.value,
      limit: PAGE_SIZE,
    });
    users.value = data.users;
    pagination.value = data.pagination;
    currentPage.value = data.pagination.page;
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load users";
  } finally {
    loading.value = false;
  }
}

async function toggleStatus(user: AdminUser) {
  const token = getAdminToken();
  if (!token) return;
  error.value = "";
  updatingId.value = user.id;
  const nextStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
  try {
    const data = await api.updateUserStatus(token, user.id, nextStatus);
    const idx = users.value.findIndex((u) => u.id === user.id);
    if (idx >= 0) users.value[idx] = data.user;
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to update user";
  } finally {
    updatingId.value = null;
  }
}

onMounted(loadUsers);
</script>

<style scoped>
.users-toolbar {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-top: 1.25rem;
  padding: 1.25rem var(--jt-table-pad-x);
}
@media (min-width: 768px) {
  .users-toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}
.users-toolbar__search {
  max-width: 20rem;
}
.users-toolbar__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.users-table-card {
  margin-top: 1rem;
  padding: 0;
  overflow: hidden;
}
.users-table-card__head {
  display: flex;
  justify-content: flex-end;
  padding: 0.85rem var(--jt-table-pad-x);
  border-bottom: 1px solid var(--jt-border);
  background: var(--jt-surface);
}
.users-table-card__count {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--jt-sage);
}

.users-loading,
.users-empty {
  padding: 2.5rem var(--jt-table-pad-x);
  font-size: 0.88rem;
  color: var(--jt-sage);
  text-align: center;
}

.users-table-wrap {
  overflow-x: auto;
}
.users-table__name {
  font-weight: 600;
  color: var(--jt-green-dark);
}
.users-table__muted {
  color: var(--jt-sage);
}
.users-table__action {
  padding: 0.5rem 1rem;
  font-size: 0.78rem;
}

.users-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 1.25rem var(--jt-table-pad-x);
  border-top: 1px solid var(--jt-border);
}
.users-pagination__btn {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.5rem 1rem;
  border-radius: var(--jt-radius);
  border: 1px solid var(--jt-border-strong);
  background: white;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--jt-green);
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0,0,0,0.02);
  transition: var(--transition-smooth);
}
.users-pagination__btn:hover:not(:disabled) {
  background: var(--jt-surface);
  border-color: var(--jt-green-light);
  transform: translateY(-1px);
}
.users-pagination__btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  transform: none;
}
.users-pagination__pages {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.users-pagination__page {
  min-width: 2.25rem;
  height: 2.25rem;
  padding: 0 0.5rem;
  border-radius: var(--jt-radius);
  border: 1px solid transparent;
  background: transparent;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--jt-sage);
  cursor: pointer;
  transition: var(--transition-smooth);
}
.users-pagination__page:hover:not(.users-pagination__page--active) {
  background: var(--jt-surface);
  color: var(--jt-green-dark);
}
.users-pagination__page--active {
  background: var(--jt-green-dark);
  color: white;
  border-color: var(--jt-green-dark);
  box-shadow: 0 4px 10px rgba(27, 67, 50, 0.18);
}
.users-pagination__ellipsis {
  padding: 0 0.35rem;
  font-size: 0.8rem;
  color: var(--jt-sage-muted);
}
.users-pagination__info {
  margin: 0;
  padding: 0 var(--jt-table-pad-x) 1.25rem;
  text-align: center;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--jt-sage-muted);
}

.users-error {
  margin: 0;
  padding: 0 var(--jt-table-pad-x) 1.25rem;
  font-size: 0.82rem;
  color: #dc2626;
}
</style>
