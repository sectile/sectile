<script lang="ts">
const defaultStay = () => ({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } });
</script>

<script setup lang="ts">
import { type TimeValue } from "@connextable/ui";

const stay = defineModel<ReturnType<typeof defaultStay>>("stay", { default: defaultStay });

const arrival = defineModel<TimeValue | null>("arrival", { default: () => ({ hour: 15, minute: 30, second: 0, millisecond: 0 }) });

const departure = defineModel<TimeValue | null>("departure", { default: () => ({ hour: 11, minute: 0, second: 0, millisecond: 0 }) });
</script>

<template>
  <UIRangeCalendar v-model="stay" v-model:start-time="arrival" v-model:end-time="departure" label="숙박 날짜" />
</template>
