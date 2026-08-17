<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Stethoscope } from "lucide-vue-next";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { adminApi, type PlantDoctorScanItem } from "@/lib/api";
import { mediaUrl } from "@/lib/media";

const DISEASE_OPTIONS = [
  { key: "leaf_chlorosis", label: "Leaf chlorosis" },
  { key: "leaf_necrosis", label: "Leaf necrosis" },
  { key: "sooty_mold", label: "Sooty mold" },
  { key: "canopy_sparse", label: "Canopy sparse" },
  { key: "pest_damage", label: "Pest damage" },
] as const;

const scans = ref<PlantDoctorScanItem[]>([]);
const loading = ref(true);
const error = ref("");
const filter = ref<"PENDING" | "ALL">("PENDING");
const labelingId = ref<string | null>(null);
const labelSpecies = ref("");
const labelStatus = ref<"CONFIRMED" | "CORRECTED" | "REJECTED">("CONFIRMED");
const labelDiseases = ref<string[]>([]);

function aiDiseaseKeys(scan: PlantDoctorScanItem): string[] {
  if (!Array.isArray(scan.diseases)) return [];
  return scan.diseases
    .map((d) => (typeof d === "object" && d && "key" in d ? String((d as { key: string }).key) : ""))
    .filter(Boolean);
}

function openLabelForm(scan: PlantDoctorScanItem) {
  labelSpecies.value = scan.speciesScientific;
  labelStatus.value = "CONFIRMED";
  labelDiseases.value = aiDiseaseKeys(scan);
}

async function load() {
  loading.value = true;
  error.value = "";
  try {
    const status = filter.value === "PENDING" ? "PENDING" : undefined;
    scans.value = await adminApi.getPlantDoctorScans(status);
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Failed to load scans";
  } finally {
    loading.value = false;
  }
}

async function submitLabel(scan: PlantDoctorScanItem) {
  labelingId.value = scan.id;
  try {
    await adminApi.labelPlantDoctorScan(scan.id, {
      labelStatus: labelStatus.value,
      confirmedSpecies: labelSpecies.value || scan.speciesScientific,
      confirmedDiseases: labelDiseases.value,
    });
    await load();
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Label failed";
  } finally {
    labelingId.value = null;
  }
}

onMounted(load);
</script>

<template>
  <div class="admin-page">
    <PageHeader
      title="Dr Juan Scans"
      subtitle="Review AI species and disease labels for model retraining"
      :icon="Stethoscope"
      icon-tone="blue"
    />

    <section class="admin-card scans-toolbar mt-6">
      <div class="users-toolbar__filters">
        <button
          type="button"
          class="admin-filter-chip"
          :class="{ active: filter === 'PENDING' }"
          @click="filter = 'PENDING'; load()"
        >
          Pending review
        </button>
        <button
          type="button"
          class="admin-filter-chip"
          :class="{ active: filter === 'ALL' }"
          @click="filter = 'ALL'; load()"
        >
          All scans
        </button>
      </div>
    </section>

    <p v-if="error" class="admin-error">{{ error }}</p>

    <section class="admin-card scans-table-card mt-4">
      <div v-if="loading" class="scans-loading">Loading scans…</div>
      <div v-else-if="!scans.length" class="empty-state scans-empty">
        <div class="empty-state__icon">
          <Stethoscope :size="24" />
        </div>
        <p class="empty-state__text">No scans found.</p>
      </div>
      <div v-else class="scans-table-wrap">
        <table class="admin-table scans-table">
          <thead>
            <tr>
              <th>Photo</th>
              <th>User</th>
              <th>AI species</th>
              <th>AI diseases</th>
              <th>Health</th>
              <th>Status</th>
              <th>Label</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="scan in scans" :key="scan.id">
              <td>
                <img
                  :src="mediaUrl(scan.foliagePhotoUrl) ?? undefined"
                  alt="Scan"
                  class="scan-thumb"
                />
              </td>
              <td>
                <div class="font-semibold text-slate-800">{{ scan.user?.fullName ?? "—" }}</div>
                <div class="admin-muted">{{ scan.user?.email }}</div>
              </td>
              <td>
                <div class="font-semibold">{{ scan.speciesCommon }}</div>
                <div class="admin-muted italic">{{ scan.speciesScientific }}</div>
                <div class="admin-muted font-bold text-[#52b788]">{{ Math.round(scan.speciesConfidence * 100) }}% confidence</div>
              </td>
              <td>
                <span v-if="!aiDiseaseKeys(scan).length" class="admin-muted">None</span>
                <span v-for="key in aiDiseaseKeys(scan)" :key="key" class="admin-tag">{{ key.replace('_', ' ') }}</span>
              </td>
              <td>
                <span class="font-semibold text-slate-800">{{ scan.healthScore }}/100</span>
                <div class="admin-muted">{{ scan.healthStatus }}</div>
              </td>
              <td>
                <StatusBadge :label="scan.labelStatus" :tone="scan.labelStatus === 'PENDING' ? 'amber' : (scan.labelStatus === 'REJECTED' ? 'red' : 'green')" />
              </td>
              <td>
                <div v-if="scan.labelStatus === 'PENDING'" class="label-form">
                  <input
                    v-model="labelSpecies"
                    :placeholder="scan.speciesScientific"
                    class="admin-field label-form__input"
                    @focus="openLabelForm(scan)"
                  />
                  <select v-model="labelStatus" class="admin-field label-form__select">
                    <option value="CONFIRMED">Confirm</option>
                    <option value="CORRECTED">Correct</option>
                    <option value="REJECTED">Reject</option>
                  </select>
                  <div class="disease-checks">
                    <label
                      v-for="opt in DISEASE_OPTIONS"
                      :key="opt.key"
                      class="disease-check"
                    >
                      <input
                        v-model="labelDiseases"
                        type="checkbox"
                        :value="opt.key"
                        @focus="openLabelForm(scan)"
                      />
                      {{ opt.label }}
                    </label>
                  </div>
                  <button
                    type="button"
                    class="admin-btn-primary label-form__submit"
                    :disabled="labelingId === scan.id"
                    @click="submitLabel(scan)"
                  >
                    {{ labelingId === scan.id ? "Saving..." : "Save label" }}
                  </button>
                </div>
                <div v-else class="admin-muted label-saved-info">
                  <div class="font-semibold text-slate-800">{{ scan.confirmedSpecies ?? "—" }}</div>
                  <div v-if="Array.isArray(scan.confirmedDiseases) && scan.confirmedDiseases.length" class="mt-1 flex flex-wrap gap-1">
                    <span v-for="disease in scan.confirmedDiseases" :key="disease" class="admin-tag">{{ disease.replace('_', ' ') }}</span>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.scan-thumb {
  width: 3.75rem;
  height: 3.75rem;
  object-fit: cover;
  border-radius: var(--jt-radius);
  box-shadow: var(--jt-shadow);
  border: 1px solid var(--jt-border);
  transition: var(--transition-smooth);
}
.scan-thumb:hover {
  transform: scale(1.06);
  box-shadow: var(--jt-shadow-lg);
}

.scans-toolbar {
  padding: 1rem var(--jt-table-pad-x);
}

.scans-table-card {
  padding: 0;
  overflow: hidden;
}

.scans-loading {
  padding: 2.5rem var(--jt-table-pad-x);
  text-align: center;
  font-size: 0.88rem;
  color: var(--jt-sage);
  font-weight: 500;
}

.scans-empty {
  margin: 1.25rem;
}

.scans-table-wrap {
  overflow-x: auto;
}

.admin-muted {
  font-size: 0.75rem;
  color: var(--jt-sage-muted);
}
.admin-tag {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.72rem;
  font-weight: 700;
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
  margin: 0.125rem;
}

.label-form {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 200px;
}
.label-form__input,
.label-form__select {
  padding: 0.5rem 0.75rem;
  font-size: 0.8rem;
}
.label-form__submit {
  padding: 0.5rem 0.75rem;
  font-size: 0.78rem;
  margin-top: 0.25rem;
}

.disease-checks {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.78rem;
  background: var(--jt-surface);
  padding: 0.5rem;
  border-radius: var(--jt-radius);
  border: 1px solid var(--jt-border);
}

.disease-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  color: var(--jt-green-dark);
}
.disease-check input[type="checkbox"] {
  accent-color: var(--jt-green);
}

.label-saved-info {
  line-height: 1.4;
}
</style>
