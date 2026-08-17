<template>
  <div class="brand-logo" :class="[sizeClass, variantClass]">
    <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="16" cy="16" r="16" :fill="circleFill" />
      <path
        d="M16 6C16 6 10 11 10 17.5C10 20.5 12.5 23 16 23C19.5 23 22 20.5 22 17.5C22 11 16 6 16 6Z"
        :fill="leafFill"
      />
      <path d="M16 23V27" :stroke="stemStroke" stroke-width="2" stroke-linecap="round" />
      <path d="M13 26H19" :stroke="stemStroke" stroke-width="1.5" stroke-linecap="round" />
    </svg>
    <span v-if="showName" class="brand-logo__name">AquillarAi</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    size?: "sm" | "md" | "lg";
    showName?: boolean;
    variant?: "light" | "dark" | "inverted";
  }>(),
  { size: "md", showName: true, variant: "dark" },
);

const sizeClass = computed(() => `brand-logo--${props.size}`);
const variantClass = computed(() => `brand-logo--${props.variant}`);

const circleFill = computed(() => {
  if (props.variant === "inverted") return "rgba(255,255,255,0.15)";
  if (props.variant === "light") return "#E8F5EC";
  return "#D8F3DC";
});
const leafFill = computed(() => {
  if (props.variant === "inverted") return "#95D5B2";
  if (props.variant === "light") return "#40916C";
  return "#2D6A4F";
});
const stemStroke = computed(() => (props.variant === "inverted" ? "#D8F3DC" : "#1B4332"));
</script>

<style scoped>
.brand-logo {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
}
.brand-logo svg {
  flex-shrink: 0;
}
.brand-logo--sm .brand-logo__name {
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.03em;
}
.brand-logo--sm svg {
  width: 2rem;
  height: 2rem;
}
.brand-logo--md svg {
  width: 2rem;
  height: 2rem;
}
.brand-logo--lg svg {
  width: 2.5rem;
  height: 2.5rem;
}
.brand-logo__name {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #1b4332;
}
.brand-logo--inverted .brand-logo__name {
  color: #ffffff;
}
</style>
