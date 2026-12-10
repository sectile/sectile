<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("calendar-heatmap", {
  data: [
    [18, 24, 22, 31, 25, 9, 6],
    [26, 31, 30, 28, 34, 14, 8],
    [20, 29, 35, 40, 36, 15, 9],
    [28, 35, 36, 32, 38, 17, 11],
    [30, 37, 31, 28, 44, 16, 12],
    [32, 39, 34, 44, 46, 20, 14],
    [37, 42, 40, 38, 51, 24, 16],
    [34, 29, 13, 0, 0, 10, 8],
    [25, 36, 33, 42, 41, 19, 13],
    [30, 42, 39, 45, 36, 15, 12],
    [43, 47, 39, 46, 55, 23, 16],
    [39, 42, 46, 49, 52, 21, 15],
  ].flat().map((value, day) => ({ date: Date.UTC(2026, 7, 3 + day), value })),
});
</script>

<template>
  <UICalendarHeatmap v-bind="chart" label="2026년 8월부터 10월까지 일별 주문 수" value-label="주문 수 (건)" />
</template>
