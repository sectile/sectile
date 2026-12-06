<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const weeks = [[9, 14, 12, 20, 15, 4, 0], [12, 16, 22, 25, 19, 5, 2], [22, 18, 24, 30, 16, 9, 6], [27, 32, 21, 27, 34, 8, 5], [15, 28, 34, 39, 31, 11, 4]];
const days = weeks.flat().map((value, index) => ({ date: Date.UTC(2026, 7, 3 + index), value }));
const windows = [[0, 2], [0, 4], [2, 5], [3, 5], [1, 4]] as const;
const chart = computed(() => {
  const [first, end] = windows[step]!;
  return createChartData("calendar-heatmap", { data: days.slice(first * 7, end * 7) });
});
</script>

<template>
  <UICalendarHeatmap v-bind="chart" label="표시 기간에 포함된 주차별 작업 기록" value-label="완료 작업 (건)" :animate="{ update: true }" />
</template>
