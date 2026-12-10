<script setup lang="ts">
import { type DateValue } from "@connextable/ui";
import { ref } from "vue";

const min = { year: 2026, month: 4, day: 1 };
const max = { year: 2026, month: 9, day: 30 };
const range = ref<{ start: DateValue; end: DateValue } | null>(null);
</script>

<template>
  <UIDateRangeField picker granularity="month" v-model="range" :default-highlighted-value="min" :min="min" :max="max" label="보고 기간" />
</template>
