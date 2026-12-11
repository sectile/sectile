<script setup lang="ts">
import { createChartData } from '@sectile/opus'

// The lower and upper bounds are the 10th and 90th percentile of four weeks of responses at each hour.
const chart = createChartData('band', {
  data: [
    { id: 0, hour: 0, lower: 42, upper: 70 },
    { id: 2, hour: 2, lower: 40, upper: 64 },
    { id: 4, hour: 4, lower: 39, upper: 62 },
    { id: 6, hour: 6, lower: 44, upper: 78 },
    { id: 8, hour: 8, lower: 55, upper: 112 },
    { id: 10, hour: 10, lower: 60, upper: 128 },
    { id: 12, hour: 12, lower: 74, upper: 178 },
    { id: 14, hour: 14, lower: 64, upper: 142 },
    { id: 16, hour: 16, lower: 62, upper: 134 },
    { id: 18, hour: 18, lower: 72, upper: 170 },
    { id: 20, hour: 20, lower: 66, upper: 150 },
    { id: 22, hour: 22, lower: 50, upper: 96 },
    { id: 24, hour: 24, lower: 43, upper: 72 },
  ],
  x: { field: 'hour', label: '시각', unit: '시', ticks: 7, domain: { kind: 'numeric', minimum: 0, maximum: 24 } },
})
</script>

<template>
  <UIBandChart v-bind="chart" tooltip label="시간대별 평소 응답 시간 범위"
    :y="{ label: '응답 시간', unit: 'ms', domain: { kind: 'numeric', minimum: 0, maximum: 200 }, ticks: 5 }" />
</template>
