<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("heatmap", {
  data: [
    [18, 37, 12, 28],
    [29, 20, 45, 52],
    [57, 48, 23, 34],
  ].slice(0, step + 1).flatMap((values, floor) => values.map((value, room) => ({
    id: `${floor}-${room}`, x: ["동쪽", "서쪽", "남쪽", "북쪽"][room]!, y: `${floor + 1}층`, value,
  }))),
}));
</script>

<template>
  <UIHeatmapChart v-bind="chart" label="층과 구역별 입장 인원" value-label="입장 (명)" :animate="{ update: true }" />
</template>
