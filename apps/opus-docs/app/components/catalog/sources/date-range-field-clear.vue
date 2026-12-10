<script setup lang="ts">
const range = defineModel<{ start: { year: number; month: number; day: number }; end: { year: number; month: number; day: number } } | null>("range", { default: () => ({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
}) });
</script>

<template>
  <UIDateRangeField v-model="range" clearable />
</template>
