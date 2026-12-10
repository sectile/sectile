<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("candlestick", {
  data: ([
    [110, 118, 103, 116], [116, 120, 94, 98], [98, 108, 91, 103],
    [103, 127, 100, 125], [125, 136, 114, 130],
  ] as const).map(([open, high, low, close], index) => ({ date: Date.UTC(2026, 7, 17 + index), open, high, low, close }))
    .slice(step),
}));
</script>

<template>
  <UICandlestickChart v-bind="chart" label="조회 기간의 거래일별 가격"
    :y-axis="{ label: '가격', domain: { kind: 'numeric', minimum: 80, maximum: 140 } }" :animate="{ update: true }" />
</template>
