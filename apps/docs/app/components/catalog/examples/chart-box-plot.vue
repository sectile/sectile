<script setup lang="ts">
import { createChartData } from '@sectile/opus'

// Each summary is the lower whisker, first quartile, median, third quartile and upper whisker.
const chart = createChartData('box-plot', {
  data: [
    { id: 'list', category: '목록 조회', summary: [38, 52, 61, 74, 96] },
    { id: 'search', category: '검색', summary: [70, 102, 118, 136, 168] },
    { id: 'checkout', category: '결제', summary: [64, 88, 121, 214, 352] },
  ],
})
</script>

<template>
  <UIBoxPlotChart v-bind="chart" tooltip label="API별 응답 시간 분포"
    :value-axis="{ label: '응답 시간', unit: 'ms', domain: { kind: 'numeric', minimum: 0, maximum: 400 }, ticks: 5 }" />
</template>
