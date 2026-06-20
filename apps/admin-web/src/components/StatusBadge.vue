<template>
  <span
    class="status-badge"
    :class="`status-badge--${tone ?? 'green'}`"
  >
    {{ label }}
  </span>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string;
    tone?: "green" | "amber" | "red" | "gray" | "blue";
  }>(),
  { tone: "green" },
);
</script>

<style scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 0.28rem 0.65rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  line-height: 1;
}
.status-badge--green {
  background: linear-gradient(135deg, #e8f5ec, #d4edda);
  color: #1b7a3d;
  border: 1px solid rgba(82, 183, 136, 0.3);
}
.status-badge--amber {
  background: linear-gradient(135deg, #fef3e2, #fde8c8);
  color: #b45309;
  border: 1px solid rgba(245, 158, 11, 0.25);
}
.status-badge--red {
  background: linear-gradient(135deg, #fee8e8, #fdd5d5);
  color: #dc2626;
  border: 1px solid rgba(239, 68, 68, 0.2);
}
.status-badge--gray {
  background: linear-gradient(135deg, #f3f4f6, #e5e7eb);
  color: #6b7280;
  border: 1px solid rgba(156, 163, 175, 0.25);
}
.status-badge--blue {
  background: linear-gradient(135deg, #e8f2fc, #cce3f7);
  color: #1d6a9a;
  border: 1px solid rgba(59, 130, 246, 0.2);
}
</style>
