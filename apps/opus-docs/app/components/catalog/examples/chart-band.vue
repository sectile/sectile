<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("band", {
  data: [
    { id: "mon", day: 1, lower: 18, upper: 26 },
    { id: "tue", day: 2, lower: 16, upper: 24 },
    { id: "wed", day: 3, lower: 19, upper: 29 },
    { id: "thu", day: 4, lower: 21, upper: 31 },
    { id: "fri", day: 5, lower: 20, upper: 27 },
  ],
  x: { field: "day", ticks: 5, label: "일차" },
});
</script>

<template>
  <UIBandChart v-bind="chart" label="일별 예상 기온 범위" :y="{ label: '기온', unit: '°C' }" />
</template>
