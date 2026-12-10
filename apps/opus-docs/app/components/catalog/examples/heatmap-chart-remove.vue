<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const racks = ["A", "B", "C", "D"];
const aisles = ["앞 통로", "중앙 통로", "뒤 통로"];
const excluded = [new Set<number>(), new Set([1, 6]), new Set([1, 3, 4, 6, 9])];
const chart = computed(() => createChartData("heatmap", {
  data: [
    [17, 26, 22, 38],
    [31, 24, 52, 22],
    [46, 15, 39, 33],
  ].flatMap((values, aisle) => values.map((value, rack) => ({
    id: aisle * 4 + rack, x: racks[rack]!, y: aisles[aisle]!, value,
  }))).filter(({ id }) => !excluded[step]!.has(id)),
  x: { field: "x", domain: { kind: "categorical", values: racks } },
  y: { field: "y", domain: { kind: "categorical", values: aisles } },
}));
</script>

<template>
  <UIHeatmapChart v-bind="chart" label="창고 통로별 온도 기록" value-label="온도 (°C)" :animate="{ update: true }" />
</template>
