<script lang="ts">
export const candles = [
  [6, 100, 104, 98, 103], [7, 103, 107, 101, 105], [8, 105, 106, 100, 101], [9, 101, 107, 100, 106], [10, 106, 110, 104, 109],
  [13, 109, 112, 104, 105], [14, 105, 108, 103, 107], [15, 107, 115, 106, 114], [16, 114, 116, 112, 113], [17, 113, 120, 111, 118],
].map(([day, open, high, low, close]) => ({
  date: Date.UTC(2026, 6, day!),
  open: open!,
  high: high!,
  low: low!,
  close: close!,
}));

</script>

<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { days = 10 } = defineProps<{ days?: 5 | 10 }>();
const chart = computed(() => createChartData("candlestick", { data: candles.slice(-days) }));
</script>

<template>
  <UICandlestickChart v-bind="chart" label="가상 종목의 거래일별 가격" :animate="{ update: true }"
    :x-axis="{ ticks: 5 }" :y-axis="{ label: '가격', ticks: 5 }" />
</template>
