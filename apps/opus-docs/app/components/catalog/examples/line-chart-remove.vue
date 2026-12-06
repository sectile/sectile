<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("line", {
  data: [
    { id: 1, day: "월", measured: 31, lower: 24, upper: 50 },
    { id: 2, day: "화", measured: 48, lower: 32, upper: 67 },
    { id: 3, day: "수", measured: 34, lower: 18, upper: 59 },
    { id: 4, day: "목", measured: 53, lower: 35, upper: 80 },
    { id: 5, day: "금", measured: 42, lower: 29, upper: 72 },
  ],
  x: { field: "day", scale: "categorical" },
  series: ([
    { field: "measured", label: "실측" },
    { field: "lower", label: "하한 예측" },
    { field: "upper", label: "상한 예측" },
  ] as const).slice(0, 3 - step),
}));
</script>

<template>
  <UILineChart v-bind="chart" label="일별 전력 사용량"
    :y="{ unit: 'kWh', domain: { kind: 'numeric', minimum: 0, maximum: 90 } }" :animate="{ update: true }" />
</template>
