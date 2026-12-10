<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("line", {
  data: [24, 32, 29, 46, 38, 56, 51, 68, 61, 77, 73, 88].map((visits, index) => ({
    id: index,
    month: `${index + 1}월`,
    visits,
  })),
  x: { field: "month", scale: "categorical", ticks: 12 },
  series: [{ field: "visits", label: "방문자 (천 명)" }],
  styles: { area: {} },
});
</script>

<template>
  <UILineChart v-bind="chart" label="월별 방문자 추이"
    :y="{ domain: { kind: 'numeric', minimum: 0, maximum: 100 }, ticks: 5 }" />
</template>
