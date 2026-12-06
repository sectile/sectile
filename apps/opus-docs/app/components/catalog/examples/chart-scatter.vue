<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("scatter", {
  data: [
    [5, 42], [8, 37], [9, 45], [11, 36], [12, 42], [14, 28], [14, 36], [15, 34],
    [17, 39], [18, 27], [19, 31], [20, 34], [22, 28], [23, 33], [25, 26], [26, 29],
    [27, 24], [28, 28], [30, 22], [31, 19], [32, 26], [34, 16], [36, 22], [38, 14],
  ].map(([x, y], id) => ({ id, x, y })),
  x: { domain: { kind: "numeric", minimum: 0, maximum: 40 }, ticks: 5, label: "대기 시간 (분)" },
  y: { domain: { kind: "numeric", minimum: 0, maximum: 50 }, ticks: 6, label: "처리량 (건)" },
});
</script>

<template>
  <UIScatterChart v-bind="chart" label="대기 시간과 처리량의 관계" />
</template>
