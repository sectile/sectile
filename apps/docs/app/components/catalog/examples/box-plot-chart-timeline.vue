<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
// Weekly summaries after the checkout fix: the other APIs hold steady while checkout narrows.
const weeks = [
  { list: [38, 52, 61, 74, 96], search: [70, 102, 118, 136, 168], checkout: [64, 88, 121, 214, 352] },
  { list: [37, 51, 60, 73, 95], search: [71, 103, 117, 138, 170], checkout: [62, 86, 116, 180, 296] },
  { list: [39, 53, 62, 75, 98], search: [69, 100, 116, 134, 166], checkout: [60, 84, 110, 150, 240] },
  { list: [38, 52, 61, 74, 96], search: [70, 101, 118, 136, 168], checkout: [58, 80, 104, 128, 196] },
  { list: [37, 51, 60, 72, 94], search: [70, 102, 119, 137, 169], checkout: [56, 78, 98, 118, 160] },
] as const
const apis = [
  { id: 'list', category: '목록 조회' },
  { id: 'search', category: '검색' },
  { id: 'checkout', category: '결제' },
] as const
const chart = computed(() => createChartData('box-plot', {
  data: apis.map(({ id, category }) => ({ id, category, summary: weeks[step]![id] })),
}))
</script>

<template>
  <UIBoxPlotChart v-bind="chart" label="결제 개선 후 주차별 API 응답 시간 분포"
    :value-axis="{ label: '응답 시간', unit: 'ms', domain: { kind: 'numeric', minimum: 0, maximum: 400 }, ticks: 5 }"
    :animate="{ update: true }" />
</template>
