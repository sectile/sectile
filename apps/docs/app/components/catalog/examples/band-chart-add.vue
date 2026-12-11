<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const days = [3, 4, 6]
const chart = computed(() => createChartData('band', {
  data: [
    { id: 1, x: 1, lower: 14, upper: 21 },
    { id: 2, x: 2, lower: 12, upper: 23 },
    { id: 3, x: 3, lower: 16, upper: 26 },
    { id: 4, x: 4, lower: 15, upper: 30 },
    { id: 5, x: 5, lower: 13, upper: 25 },
    { id: 6, x: 6, lower: 10, upper: 23 },
  ].slice(0, days[step]),
  x: { label: '예보일', unit: '일차', ticks: 6, domain: { kind: 'numeric', minimum: 1, maximum: 6 } },
}))
</script>

<template>
  <UIBandChart v-bind="chart" label="발표된 날짜별 최저 기온과 최고 기온"
    :y="{ label: '기온', unit: '°C', domain: { kind: 'numeric', minimum: 5, maximum: 35 }, ticks: 4 }" :animate="{ update: true }" />
</template>
