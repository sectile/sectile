<script setup lang="ts">
import { type DateValue } from "@connextable/ui";
import { ref } from "vue";

const min = { year: 2025, month: 1, day: 1 };
const max = { year: 2030, month: 12, day: 31 };
const range = ref<{ start: DateValue; end: DateValue } | null>(null);
</script>

<template>
  <UIDateRangeField picker granularity="year" v-model="range" :default-highlighted-value="min" :min="min" :max="max" label="기록 연도" />
</template>
