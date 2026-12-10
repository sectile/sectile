<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const days = ["월", "화", "수", "목", "금", "토", "일"];
const chart = createChartData("heatmap", {
  data: [
    { label: "09시", counts: [18, 24, 22, 17, 25, 9, 6] },
    { label: "12시", counts: [26, 37, 34, 25, 33, 14, 8] },
    { label: "15시", counts: [35, 40, 31, 38, 27, 17, 11] },
    { label: "18시", counts: [19, 21, 27, 24, 22, 13, 7] },
  ].flatMap(({ label, counts }) => counts.map((value, index) => ({ id: `${days[index]}-${label}`, x: days[index]!, y: label, value }))),
  styles: { scale: { low: "#ebe9f7", mid: "#9d8ac8", high: "#4a3983" } },
});
</script>

<template>
  <UIHeatmapChart v-bind="chart" label="요일과 시간대별 요청 수" value-label="요청 수" />
</template>
