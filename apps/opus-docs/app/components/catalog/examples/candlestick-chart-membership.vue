<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const prices = [[100, 108, 96, 106], [106, 122, 104, 120], [120, 123, 108, 111],
  [111, 116, 97, 99], [99, 110, 95, 108], [108, 126, 106, 123], [123, 132, 119, 129]] as const;
const trades = prices.map(([open, high, low, close], index) => ({ date: Date.UTC(2026, 7, 10 + index), open, high, low, close }));
const ranges = [[0, 3], [0, 5], [2, 6], [3, 7], [4, 7]] as const;
const chart = computed(() => {
  const [first, end] = ranges[step]!;
  return createChartData("candlestick", { data: trades.slice(first, end) });
});
</script>

<template>
  <UICandlestickChart v-bind="chart" label="표시 기간의 마감 가격"
    :y-axis="{ label: '가격', domain: { kind: 'numeric', minimum: 90, maximum: 135 } }" :animate="{ update: true }" />
</template>
