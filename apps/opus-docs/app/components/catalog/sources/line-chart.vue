<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("line", {
  data: [
    { day: "월", visits: 62 },
    { day: "화", visits: 74 },
    { day: "수", visits: 68 },
    { day: "목", visits: 81 },
    { day: "금", visits: 93 },
  ],
  x: { field: "day", scale: "categorical" },
  series: [{ field: "visits", label: "방문 수" }],
});
</script>

<template>
  <UILineChart v-bind="chart" label="요일별 방문 추이" :y="{ label: '방문 수', unit: '회' }" />
</template>
