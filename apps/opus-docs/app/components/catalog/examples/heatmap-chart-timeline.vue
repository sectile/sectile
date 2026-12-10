<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const snapshots = [
  [60, 53, 17, 6, 38, 25, 5, 4, 12, 3, 0, 3],
  [13, 15, 61, 56, 6, 10, 48, 43, 4, 4, 12, 5],
  [6, 9, 15, 6, 12, 61, 53, 12, 7, 42, 45, 10],
  [7, 6, 9, 12, 5, 11, 31, 40, 6, 14, 58, 61],
  [12, 4, 9, 5, 43, 37, 13, 6, 61, 53, 10, 5],
];
const chart = computed(() => createChartData("heatmap", {
  data: snapshots[step]!.map((value, id) => ({ id, x: `구역 ${id % 4 + 1}`, y: `${Math.floor(id / 4) + 1}열`, value })),
}));
</script>

<template>
  <UIHeatmapChart v-bind="chart" label="시간대별 구역 이용자" value-label="이용자 (명)" :animate="{ update: true }" />
</template>
