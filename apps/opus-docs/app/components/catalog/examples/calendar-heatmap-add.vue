<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const weeks = [2, 3, 5];
const chart = computed(() => createChartData("calendar-heatmap", {
  data: [
    [2, 5, 3, 9, 4, 0, 1],
    [7, 12, 2, 4, 6, 1, 0],
    [11, 3, 12, 8, 5, 0, 2],
    [4, 8, 9, 3, 6, 1, 0],
    [2, 3, 7, 8, 9, 0, 1],
  ].slice(0, weeks[step]).flat().map((value, index) => ({ date: Date.UTC(2026, 7, 3 + index), value })),
}));
</script>

<template>
  <UICalendarHeatmap v-bind="chart" label="주차별 검토 완료 기록" value-label="완료 (건)" :animate="{ update: true }" />
</template>
