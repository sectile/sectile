<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const prices: readonly (readonly [number, number, number, number])[] = [[100, 105, 98, 103], [103, 109, 101, 106], [106, 107, 100, 102], [102, 108, 100, 107]];
const past = prices.map(([open, high, low, close], index) => ({ date: Date.UTC(2026, 7, 10 + index), open, high, low, close }));
const active = [[108, 106, 107], [127, 106, 125], [127, 89, 94], [127, 85, 88], [130, 85, 123]] as const;
const chart = computed(() => {
  const [high, low, close] = active[step]!;
  return createChartData("candlestick", { data: [...past, { date: Date.UTC(2026, 7, 14), open: 107, high, low, close }] });
});
</script>

<template>
  <UICandlestickChart v-bind="chart" label="장중 거래 가격" :y-axis="{ label: '가격', domain: { kind: 'numeric', minimum: 80, maximum: 135 } }"
    :animate="{ update: true }" />
</template>
