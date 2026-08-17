<template>
  <div class="admin-page">
    <PageHeader
      title="Dashboard"
      subtitle="Overview of grove operations and platform health"
      :icon="LayoutDashboard"
      icon-tone="green"
    />

    <div v-if="loading" class="mt-8 flex items-center gap-2 text-sm text-[#52796F]">
      <Loader2 :size="16" class="animate-spin" />
      Loading dashboard...
    </div>

    <template v-else-if="stats">
      <div class="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          v-for="card in statCards"
          :key="card.label"
          :label="card.label"
          :value="card.value"
          :icon="card.icon"
          :tone="card.tone"
          :danger="card.danger"
        />
      </div>

      <div class="mt-6 grid gap-5 lg:grid-cols-2">
        <section class="admin-card">
          <div class="admin-section-title">
            <div class="admin-section-title__icon admin-section-title__icon--amber">
              <AlertTriangle :size="15" />
            </div>
            <h2>Needs attention</h2>
          </div>

          <div v-if="needsAttention.length === 0" class="empty-state">
            <div class="empty-state__icon">
              <CheckCircle2 :size="22" />
            </div>
            <p class="empty-state__text">All clear — no urgent items right now.</p>
          </div>
          <div v-else class="space-y-2">
            <div
              v-for="item in needsAttention"
              :key="item.id"
              class="attention-item"
              :class="{
                'attention-item--urgent': item.level === 'URGENT',
                'attention-item--action': item.level === 'ACTION_REQUIRED',
                'attention-item--monitoring': item.level === 'MONITORING',
              }"
            >
              <div>
                <p class="font-semibold text-[#1B4332]">{{ item.title }}</p>
                <p class="mt-0.5 text-sm text-[#52796F]">{{ item.detail }}</p>
              </div>
              <StatusBadge :label="item.level.replace('_', ' ')" :tone="badgeTone(item.level)" />
            </div>
          </div>
        </section>

        <section class="admin-card">
          <div class="admin-section-title">
            <div class="admin-section-title__icon admin-section-title__icon--blue">
              <Activity :size="15" />
            </div>
            <h2>Recent activity</h2>
          </div>

          <div v-if="recentActivity.length === 0" class="empty-state">
            <div class="empty-state__icon">
              <Activity :size="22" />
            </div>
            <p class="empty-state__text">No recent activity yet.</p>
          </div>
          <div v-else class="activity-feed">
            <div v-for="item in recentActivity" :key="item.id" class="activity-item">
              <div class="activity-item__dot">
                <component :is="activityIcon(item)" :size="13" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="font-semibold text-[#1B4332]">{{ item.title }}</p>
                <p class="text-sm text-[#52796F]">{{ item.detail }}</p>
                <p class="mt-0.5 text-xs text-[#8FA89A]">{{ formatTime(item.time) }}</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section class="grove-health-card mt-6">
        <div class="flex items-center gap-4">
          <div class="grove-health-card__ring">
            <svg width="72" height="72" viewBox="0 0 72 72">
              <circle cx="36" cy="36" r="30" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="6" />
              <circle
                cx="36"
                cy="36"
                r="30"
                fill="none"
                stroke="#95D5B2"
                stroke-width="6"
                stroke-linecap="round"
                :stroke-dasharray="`${healthCircumference} 188`"
              />
            </svg>
            <span class="grove-health-card__ring-label">{{ stats.healthPercent }}%</span>
          </div>
          <div>
            <h2 class="text-lg font-bold">Grove health</h2>
            <p class="mt-0.5 text-sm text-white/70">
              {{ stats.totalTrees }} trees monitored across {{ stats.activePlots }} active plot{{ stats.activePlots === 1 ? "" : "s" }}
            </p>
            <div class="health-bar mt-3 w-52 max-w-full" style="background: rgba(255,255,255,0.15)">
              <div class="health-bar__fill" :style="{ width: `${stats.healthPercent}%` }" />
            </div>
          </div>
        </div>
        <RouterLink
          to="/dashboard/map"
          class="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white no-underline transition hover:bg-white/20"
        >
          <Globe :size="15" />
          View global map
        </RouterLink>
      </section>
    </template>

    <p v-if="error" class="mt-4 text-sm text-red-600">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Globe,
  LayoutDashboard,
  Loader2,
  MapPin,
  Ticket,
  TreePine,
} from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import StatCard from "@/components/StatCard.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import {
  getDashboard,
  type ActivityItem,
  type AttentionItem,
  type DashboardStats,
} from "@/lib/api";
import { getAdminToken } from "@/lib/auth";

const stats = ref<DashboardStats | null>(null);
const needsAttention = ref<AttentionItem[]>([]);
const recentActivity = ref<ActivityItem[]>([]);
const loading = ref(true);
const error = ref("");

const healthCircumference = computed(() => {
  if (!stats.value) return 0;
  return Math.round((stats.value.healthPercent / 100) * 188);
});

const statCards = computed(() => {
  if (!stats.value) return [];
  return [
    { label: "Unassigned plots", value: stats.value.unassignedPlots, icon: ClipboardList, tone: "amber" as const },
    { label: "Active plots", value: stats.value.activePlots, icon: MapPin, tone: "green" as const },
    { label: "Total trees", value: stats.value.totalTrees, icon: TreePine, tone: "teal" as const },
    {
      label: "Intensive Care trees",
      value: `${stats.value.atRiskPercent}%`,
      icon: AlertTriangle,
      tone: "red" as const,
      danger: stats.value.atRiskPercent > 0,
    },
    { label: "Visits this week", value: stats.value.visitsThisWeek, icon: Activity, tone: "blue" as const },
    { label: "Pending codes", value: stats.value.pendingInvestorCodes, icon: Ticket, tone: "slate" as const },
  ];
});

function badgeTone(level: string) {
  if (level === "URGENT") return "red" as const;
  if (level === "ACTION_REQUIRED") return "amber" as const;
  return "blue" as const;
}

function activityIcon(item: ActivityItem): Component {
  if (item.title.toLowerCase().includes("visit")) return MapPin;
  if (item.title.toLowerCase().includes("code") || item.title.toLowerCase().includes("redeem")) return Ticket;
  return Activity;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString();
}

onMounted(async () => {
  const token = getAdminToken();
  if (!token) return;
  try {
    const data = await getDashboard(token);
    stats.value = data.stats;
    needsAttention.value = data.needsAttention;
    recentActivity.value = data.recentActivity;
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Failed to load dashboard";
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.animate-spin {
  animation: spin 1s linear infinite;
}
</style>
