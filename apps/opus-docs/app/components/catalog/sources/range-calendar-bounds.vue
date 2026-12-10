<script setup lang="ts">
import { type DateValue } from "@connextable/ui";

const range = defineModel<{ start: DateValue; end: DateValue } | null>("range", { default: null });

const min = { year: 2026, month: 8, day: 20 };

const max = { year: 2026, month: 8, day: 27 };
</script>

<template>
  <UIRangeCalendar v-model="range" :default-highlighted-value="min" :min="min" :max="max" label="예약 가능 기간" />
</template>
