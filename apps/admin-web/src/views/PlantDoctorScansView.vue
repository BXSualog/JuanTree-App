<script setup lang="ts">
import { onMounted, ref } from "vue";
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
  <div>
    <PageHeader
      title="Dr Juan Scans"
      subtitle="Review AI species and disease labels for model retraining"
    />

    <div class="admin-toolbar">
      <button
        type="button"
        class="admin-btn admin-btn--secondary"
        :class="{ 'admin-btn--active': filter === 'PENDING' }"
        @click="filter = 'PENDING'; load()"
      >
        Pending review
      </button>
      <button
        type="button"
        class="admin-btn admin-btn--secondary"
        :class="{ 'admin-btn--active': filter === 'ALL' }"
        @click="filter = 'ALL'; load()"
      >
        All scans
      </button>
    </div>

    <p v-if="error" class="admin-error">{{ error }}</p>
    <p v-if="loading">Loading scans…</p>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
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
                :src="mediaUrl(scan.foliagePhotoUrl)"
                alt="Scan"
                class="scan-thumb"
              />
            </td>
            <td>
              <div>{{ scan.user?.fullName ?? "—" }}</div>
              <div class="admin-muted">{{ scan.user?.email }}</div>
            </td>
            <td>
              {{ scan.speciesCommon }}
              <div class="admin-muted">{{ scan.speciesScientific }}</div>
              <div class="admin-muted">{{ Math.round(scan.speciesConfidence * 100) }}%</div>
            </td>
            <td>
              <span v-if="!aiDiseaseKeys(scan).length" class="admin-muted">None</span>
              <span v-for="key in aiDiseaseKeys(scan)" :key="key" class="admin-tag">{{ key }}</span>
            </td>
            <td>{{ scan.healthScore }} — {{ scan.healthStatus }}</td>
            <td>
              <StatusBadge :status="scan.labelStatus" />
            </td>
            <td>
              <div v-if="scan.labelStatus === 'PENDING'" class="label-form">
                <input
                  v-model="labelSpecies"
                  :placeholder="scan.speciesScientific"
                  class="admin-input admin-input--sm"
                  @focus="openLabelForm(scan)"
                />
                <select v-model="labelStatus" class="admin-input admin-input--sm">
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
                  class="admin-btn admin-btn--primary admin-btn--sm"
                  :disabled="labelingId === scan.id"
                  @click="submitLabel(scan)"
                >
                  Save label
                </button>
              </div>
              <div v-else class="admin-muted">
                <div>{{ scan.confirmedSpecies ?? "—" }}</div>
                <div v-if="Array.isArray(scan.confirmedDiseases) && scan.confirmedDiseases.length">
                  {{ (scan.confirmedDiseases as string[]).join(", ") }}
                </div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!scans.length" class="admin-muted">No scans yet.</p>
    </div>
  </div>
</template>

<style scoped>
.scan-thumb {
  width: 56px;
  height: 56px;
  object-fit: cover;
  border-radius: 8px;
}

.label-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 200px;
}

.disease-checks {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}

.disease-check {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
