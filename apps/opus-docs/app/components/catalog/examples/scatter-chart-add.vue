<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const count = [3, 5, 6];
const chart = computed(() => createChartData("scatter", {
  data: [
    { id: "A1", x: 82, y: 380 },
    { id: "A2", x: 108, y: 530 },
    { id: "B1", x: 146, y: 590 },
    { id: "B2", x: 165, y: 800 },
    { id: "C1", x: 118, y: 760 },
    { id: "C2", x: 193, y: 680 },
  ].slice(0, count[step]),
  x: { label: "소비 전력", unit: "W", domain: { kind: "numeric", minimum: 50, maximum: 210 } },
  y: { label: "처리량", unit: "건/초", domain: { kind: "numeric", minimum: 200, maximum: 900 } },
}));
</script>

<template>
  <UIScatterChart v-bind="chart" label="장비별 소비 전력과 처리량" :animate="{ update: true }" />
</template>
