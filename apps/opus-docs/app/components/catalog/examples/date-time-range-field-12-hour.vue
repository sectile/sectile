<script setup lang="ts">
import type { DateTimeRange, TemporalInputFormats } from "@connextable/ui";
import { ref } from "vue";

const inputFormats: TemporalInputFormats = {
  time: { hourCycle: "h12", dayPeriodPosition: "before", dayPeriods: ["오전", "오후"] },
};

const range = ref<DateTimeRange | null>({
  start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 0, second: 0, millisecond: 0 } },
  end: { date: { year: 2026, month: 8, day: 23 }, time: { hour: 18, minute: 0, second: 0, millisecond: 0 } },
});
</script>

<template>
  <UITemporalProvider :input-formats="inputFormats">
    <UIDateTimeRangeField v-model="range" start-label="시작 일시" end-label="종료 일시" picker />
  </UITemporalProvider>
</template>
