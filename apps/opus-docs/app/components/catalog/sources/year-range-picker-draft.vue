<script setup lang="ts">
import { type DateValue } from "@connextable/ui";

const referenceDate = { year: 2026, month: 1, day: 1 };

const range = defineModel<{ start: DateValue; end: DateValue } | null>("range", { default: null });
</script>

<template>
  <div>
    <UIDateRangeField picker granularity="year" v-model="range" label="계획 기간" :reference-date="referenceDate" />
  </div>
</template>
