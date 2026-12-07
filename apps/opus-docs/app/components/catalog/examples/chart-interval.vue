<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("interval", {
  data: [
    { id: "설계", lane: "설계", start: Date.UTC(2026, 11, 7), end: Date.UTC(2026, 11, 10) },
    { id: "구현", lane: "구현", start: Date.UTC(2026, 11, 9), end: Date.UTC(2026, 11, 15) },
    { id: "검토", lane: "검토", start: Date.UTC(2026, 11, 14), end: Date.UTC(2026, 11, 18) },
  ],
  styles: {
    palette: ["#4086a5"],
    byId: new Map([["구현", { interval: { fill: "#7959ae" } }], ["검토", { interval: { fill: "#268275" } }]]),
  },
});
</script>

<template>
  <UIIntervalChart v-bind="chart" label="업무별 일정" :time-axis="{ label: '날짜' }" />
</template>
