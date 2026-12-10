<script setup lang="ts">
import { type DateValue, type TimeValue } from "@connextable/ui";

const date = defineModel<DateValue | null>("date", { default: () => ({ year: 2026, month: 8, day: 22 }) });

const time = defineModel<TimeValue | null>("time", { default: null });
</script>

<template>
  <UICalendar v-model="date" v-model:time="time" label="방문 날짜" />
</template>
