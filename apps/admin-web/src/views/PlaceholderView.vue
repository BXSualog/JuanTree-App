<template>
  <div class="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
    <div class="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e8f5ec] to-[#d8f3dc] text-[#2D6A4F]">
      <Leaf :size="32" />
    </div>
    <h1 class="mt-4 text-2xl font-bold text-[#1B4332]">{{ title }}</h1>
    <p class="mt-2 max-w-md text-sm text-[#52796F]">{{ description }}</p>
    <p class="mt-6 rounded-full bg-[#E8F5EC] px-4 py-2 text-xs font-semibold text-[#2D6A4F]">Coming in next phase</p>
  </div>
</template>

<script setup lang="ts">
import { Leaf } from "lucide-vue-next";

defineProps<{
  title: string;
  description: string;
}>();
</script>
