<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const chart = computed(() => createChartData('box-plot', {
  data: ([
    { id: 'city', category: '도심', summary: [2, 12, 19, 27, 41] },
    { id: 'suburb', category: '교외', summary: [5, 13, 31, 39, 52] },
    { id: 'mountain', category: '산간', summary: [18, 31, 46, 61, 80] },
    { id: 'island', category: '도서', summary: [22, 33, 54, 62, 75] },
  ] as const).slice(0, 4 - step),
}))
</script>

<template>
  <UIBoxPlotChart v-bind="chart" label="지역별 평균 배송 소요 시간의 분포"
    :value-axis="{ label: '소요 시간', unit: '시간', domain: { kind: 'numeric', minimum: 0, maximum: 80 }, ticks: 5 }" :animate="{ update: true }" />
</template>
