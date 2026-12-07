<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("scatter", {
  data: [
    { id: "baseline-a", x: 22, y: 98 },
    { id: "baseline-b", x: 25, y: 96 },
    { id: "baseline-c", x: 29, y: 92 },
    { id: "warm-a", x: 36, y: 86 },
    { id: "warm-b", x: 38, y: 90 },
    { id: "low-voltage", x: 24, y: 63 },
    { id: "high-heat", x: 55, y: 60 },
  ].slice(0, 7 - step),
  x: { label: "시작 온도", unit: "°C", domain: { kind: "numeric", minimum: 15, maximum: 60 } },
  y: { label: "처리 성공률", unit: "%", domain: { kind: "numeric", minimum: 50, maximum: 100 } },
  styles: { byId: new Map([
    ["high-heat", { point: { fill: "#ad4c42" } }],
    ["low-voltage", { point: { fill: "#ad4c42" } }],
  ]) },
}));
</script>

<template>
  <UIScatterChart v-bind="chart" label="시험 환경별 처리 성공률" :animate="{ update: true }" />
</template>
