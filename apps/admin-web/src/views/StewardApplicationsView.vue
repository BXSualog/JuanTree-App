<template>
  <div class="admin-page applications-page">
    <PageHeader
      title="Steward Applications"
      subtitle="Review and approve steward applicants from the mobile app"
      :icon="ClipboardCheck"
      icon-tone="green"
    />

    <section class="admin-card applications-toolbar">
      <div class="applications-toolbar__filters">
        <button
          v-for="status in statuses"
          :key="status"
          type="button"
          class="admin-filter-chip"
          :class="{ active: activeStatus === status }"
          @click="setStatus(status)"
        >
          {{ status }}
        </button>
      </div>
    </section>

    <section class="admin-card">
      <p v-if="loading" class="applications-loading">Loading…</p>
      <p v-else-if="applications.length === 0" class="applications-empty">No applications found.</p>

      <div v-else class="applications-list">
        <article v-for="application in applications" :key="application.id" class="application-card">
          <div class="application-card__head">
            <div>
              <h3 class="application-card__name">{{ application.user.fullName }}</h3>
              <p class="application-card__meta">{{ application.user.email }}</p>
            </div>
            <StatusBadge :label="application.status" :tone="statusTone(application.status)" />
          </div>

          <div class="application-card__body">
            <div>
              <p class="application-card__label">Motivation</p>
              <p class="application-card__text">{{ application.motivation }}</p>
            </div>
            <div>
              <p class="application-card__label">Experience</p>
              <p class="application-card__text">{{ application.experience }}</p>
            </div>
            <p v-if="application.rejectReason" class="application-card__reject">
              Rejection reason: {{ application.rejectReason }}
            </p>
          </div>

          <div v-if="application.status === 'PENDING'" class="application-card__actions">
            <button
              type="button"
              class="admin-btn-secondary"
              :disabled="reviewingId === application.id"
              @click="review(application.id, 'REJECTED')"
            >
              Reject
            </button>
            <button
              type="button"
              class="admin-btn-primary"
              :disabled="reviewingId === application.id"
              @click="review(application.id, 'APPROVED')"
            >
              Approve
            </button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { ClipboardCheck } from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { api, type StewardApplicationItem } from "@/lib/api";
import { getAdminToken } from "@/lib/auth";

const statuses = ["ALL", "PENDING", "APPROVED", "REJECTED"] as const;
const activeStatus = ref<(typeof statuses)[number]>("PENDING");
const applications = ref<StewardApplicationItem[]>([]);
const loading = ref(true);
const reviewingId = ref<string | null>(null);

function statusTone(status: string) {
  if (status === "APPROVED") return "green";
  if (status === "REJECTED") return "red";
  return "amber";
}

async function loadApplications() {
  const token = getAdminToken();
  if (!token) return;
  loading.value = true;
  try {
    const data = await api.getStewardApplications(
      token,
      activeStatus.value === "ALL" ? undefined : activeStatus.value,
    );
    applications.value = data.applications;
  } finally {
    loading.value = false;
  }
}

function setStatus(status: (typeof statuses)[number]) {
  activeStatus.value = status;
  loadApplications();
}

async function review(id: string, status: "APPROVED" | "REJECTED") {
  const token = getAdminToken();
  if (!token) return;

  let rejectReason: string | undefined;
  if (status === "REJECTED") {
    const reason = window.prompt("Enter a rejection reason for the applicant:");
    if (!reason || reason.trim().length < 10) return;
    rejectReason = reason.trim();
  }

  reviewingId.value = id;
  try {
    await api.reviewStewardApplication(token, id, { status, rejectReason });
    await loadApplications();
  } catch (error) {
    window.alert(error instanceof Error ? error.message : "Review failed");
  } finally {
    reviewingId.value = null;
  }
}

onMounted(loadApplications);
</script>

<style scoped>
.applications-toolbar {
  margin-bottom: 1rem;
}
.applications-toolbar__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.applications-loading,
.applications-empty {
  margin: 0;
  padding: 1rem 0;
  color: var(--jt-sage-muted);
}
.applications-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.application-card {
  border: 1px solid var(--jt-border);
  border-radius: 0.85rem;
  padding: 1rem;
  background: white;
}
.application-card__head {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: flex-start;
}
.application-card__name {
  margin: 0;
  font-size: 1rem;
  color: var(--jt-green-dark);
}
.application-card__meta {
  margin: 0.25rem 0 0;
  color: var(--jt-sage-muted);
  font-size: 0.85rem;
}
.application-card__body {
  display: grid;
  gap: 0.85rem;
  margin-top: 1rem;
}
.application-card__label {
  margin: 0 0 0.25rem;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--jt-sage-muted);
}
.application-card__text {
  margin: 0;
  white-space: pre-wrap;
  color: var(--jt-green-dark);
  line-height: 1.5;
}
.application-card__reject {
  margin: 0;
  color: #b45309;
}
.application-card__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1rem;
}
</style>
