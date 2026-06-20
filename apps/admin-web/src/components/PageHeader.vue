<template>
  <div class="page-header">
    <div v-if="icon" class="page-header__icon" :class="iconToneClass">
      <component :is="icon" :size="22" :stroke-width="2" />
    </div>
    <div>
      <h1 class="page-header__title">{{ title }}</h1>
      <p v-if="subtitle" class="page-header__subtitle">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="page-header__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    icon?: Component;
    iconTone?: "green" | "teal" | "amber" | "blue";
  }>(),
  { iconTone: "green" },
);

const iconToneClass = computed(() => `page-header__icon--${props.iconTone}`);
</script>
