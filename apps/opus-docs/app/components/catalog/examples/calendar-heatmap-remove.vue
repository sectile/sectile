<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const excluded = [new Set<number>(), new Set([0, 6]), new Set([0, 3, 6])];
const chart = computed(() => createChartData("calendar-heatmap", {
  data: [7, 21, 6, 13, 8, 16, 10, 9, 14, 18, 4, 12, 18, 16, 6, 15, 32, 20, 8]
    .map((value, index) => ({ date: Date.UTC(2026, 7, 3 + index), value }))
    .filter(({ date }) => !excluded[step]!.has(new Date(date).getUTCDay())),
}));
</script>

<template>
  <UICalendarHeatmap v-bind="chart" label="중복 기록을 정리한 작업 달력" value-label="완료 (건)" :animate="{ update: true }" />
</template>
