<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const chart = computed(() => createChartData('band', {
  data: [
    { id: 6, x: 6, lower: 4, upper: 16 },
    { id: 7, x: 7, lower: 3, upper: 12 },
    { id: 8, x: 8, lower: 5, upper: 19 },
    { id: 9, x: 9, lower: 11, upper: 22 },
    { id: 10, x: 10, lower: 8, upper: 18 },
  ].slice(step),
  x: { label: '관측일', unit: '일', ticks: 5, domain: { kind: 'numeric', minimum: 6, maximum: 10 } },
}))
</script>

<template>
  <UIBandChart v-bind="chart" label="남은 날짜의 예상 적설량"
    :y="{ label: '적설량', unit: 'cm', domain: { kind: 'numeric', minimum: 0, maximum: 25 }, ticks: 6 }" :animate="{ update: true }" />
</template>
