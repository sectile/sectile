<script lang="ts">
export const binWidths = [5, 10, 20] as const;
type BinWidth = (typeof binWidths)[number];
</script>

<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const { binWidth = 10 } = defineProps<{ binWidth?: BinWidth }>();
const chart = createChartData("histogram", {
  data: [4, 8, 15, 18, 21, 21, 22, 26, 28, 29, 32, 34, 35, 35, 36, 38, 39, 39, 43, 44, 45, 46, 49, 52, 55, 62, 71],
});
</script>

<template>
  <UIHistogramChart v-bind="chart" label="응답 시간 구간별 빈도" :bin-width="binWidth" :animate="{ update: true }"
    :x-axis="{ label: '응답 시간 (초)' }" :y-axis="{ label: '빈도 (건)', ticks: 6 }" />
</template>
