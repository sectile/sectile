<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const countsByDay = [[5, 8, 13, 5, 9, 2, 0], [27, 31, 14, 5, 9, 2, 0], [27, 31, 37, 29, 20, 2, 0], [27, 31, 37, 29, 20, 24, 30], [34, 26, 40, 33, 31, 20, 26]];
const chart = computed(() => createChartData("calendar-heatmap", {
  data: Array.from({ length: 35 }, (_, day) => ({
    date: Date.UTC(2026, 7, 3 + day),
    value: countsByDay[step]![day % 7]! + day * 9 % 7 + Math.floor(day / 7) * 2,
  })),
}));
</script>

<template>
  <UICalendarHeatmap v-bind="chart" label="같은 날짜에 다시 집계한 작업 기록" value-label="완료 작업 (건)" :animate="{ update: true }" />
</template>
