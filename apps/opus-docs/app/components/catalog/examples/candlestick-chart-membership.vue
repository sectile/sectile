<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("candlestick", {
  data: ([[100, 108, 96, 106], [106, 122, 104, 120], [120, 123, 108, 111], [111, 116, 97, 99], [99, 130, 95, 125]] as const)
    .slice(0, step + 3).map(([open, high, low, close], index) => ({ date: Date.UTC(2026, 7, 10 + index), open, high, low, close })),
}));
</script>

<template>
  <UICandlestickChart v-bind="chart" label="표시 기간의 마감 가격"
    :y-axis="{ label: '가격', domain: { kind: 'numeric', minimum: 90, maximum: 135 } }" :animate="{ update: true }" />
</template>
