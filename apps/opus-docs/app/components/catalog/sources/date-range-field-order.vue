<script lang="ts">
const defaultRange = () => ({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } });
</script>

<script setup lang="ts">
const range = defineModel<ReturnType<typeof defaultRange>>("range", { default: defaultRange });
</script>

<template>
  <UIDateRangeField v-model="range" />
</template>
