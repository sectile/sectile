<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const count = [2, 3, 5];
const chart = computed(() => createChartData("line", {
  data: [
    { id: "mon", day: "월", latency: 92 },
    { id: "tue", day: "화", latency: 148 },
    { id: "wed", day: "수", latency: 76 },
    { id: "thu", day: "목", latency: 212 },
    { id: "fri", day: "금", latency: 134 },
  ].slice(0, count[step]),
  x: { field: "day", scale: "categorical" },
  series: [{ field: "latency", label: "응답 시간" }],
}));
</script>

<template>
  <UILineChart v-bind="chart" label="요일별 API 응답 시간"
    :y="{ unit: 'ms', domain: { kind: 'numeric', minimum: 0, maximum: 250 } }" :animate="{ update: true }" />
</template>
