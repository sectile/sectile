<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const chart = computed(() => createChartData('box-plot', {
  data: ([
    { id: 'desktop', category: '데스크톱', summary: [10, 28, 39, 47, 61] },
    { id: 'mobile', category: '휴대전화', summary: [24, 48, 69, 83, 119] },
    { id: 'tablet', category: '태블릿', summary: [14, 29, 48, 72, 100] },
    { id: 'kiosk', category: '키오스크', summary: [17, 22, 32, 43, 83] },
  ] as const).slice(0, step + 2),
}))
</script>

<template>
  <UIBoxPlotChart v-bind="chart" label="시험 환경별 첫 화면 표시 시간"
    :value-axis="{ label: '표시 시간', unit: 'ms', domain: { kind: 'numeric', minimum: 0, maximum: 120 }, ticks: 5 }" :animate="{ update: true }" />
</template>
