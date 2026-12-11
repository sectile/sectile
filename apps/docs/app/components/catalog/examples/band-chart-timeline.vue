<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
// Daily mean temperatures as observed, and how far each earlier forecast missed them.
const observed = [3, 1, -4, -6, -2, 2, 4]
const missed = [1, 3, 6, 7, 5, 2, 1]
// Each later forecast misses less and is surer of itself.
const accuracy = [0, 0.4, 0.7, 0.9, 1]
const spreads = [7, 5, 3.5, 2, 1]
const chart = computed(() => createChartData('band', {
  data: observed.map((temperature, index) => {
    const expected = temperature + missed[index]! * (1 - accuracy[step]!)
    return { id: index, date: Date.UTC(2026, 11, 14 + index), lower: expected - spreads[step]!, upper: expected + spreads[step]! }
  }),
  x: { field: 'date', scale: 'temporal', label: '날짜' },
}))
</script>

<template>
  <UIBandChart v-bind="chart" label="한 주의 일 평균기온 예보 범위"
    :y="{ label: '평균기온', unit: '°C', domain: { kind: 'numeric', minimum: -15, maximum: 15 }, ticks: 7 }"
    :animate="{ update: true }" />
</template>
