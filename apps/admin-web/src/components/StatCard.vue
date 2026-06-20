<template>
  <div class="stat-card" :class="[`stat-card--${tone}`, { 'stat-card--danger': danger }]">
    <div class="stat-card__accent" />
    <div class="stat-card__icon">
      <component :is="icon" :size="18" :stroke-width="2.25" />
    </div>
    <p class="stat-card__label">{{ label }}</p>
    <p class="stat-card__value">{{ value }}</p>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";

withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    icon: Component;
    tone?: "green" | "teal" | "amber" | "red" | "blue" | "slate";
    danger?: boolean;
  }>(),
  { tone: "green", danger: false },
);
</script>
