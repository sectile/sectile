<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Visitors per seating zone, counted hourly during opening hours (09:00 to 17:00).
// The busy spot drifts slowly across the seating plan; the same count always gives the same values.
const chart = computed(() => {
  const column = 1.5 + 1.6 * Math.sin(step * 0.9)
  const row = 1 + 1.1 * Math.sin(step * 0.55 + 1)
  return createChartData('heatmap', {
    data: Array.from({ length: 12 }, (_, id) => {
      const distance = (id % 4 - column) ** 2 + (Math.floor(id / 4) - row) ** 2
      const value = Math.round(6 + 56 * Math.exp(-distance / 1.4) + 4 * Math.sin(step * 1.7 + id))
      return { id, x: `구역 ${id % 4 + 1}`, y: `${Math.floor(id / 4) + 1}열`, value }
    }),
  })
})

watchEffect(() => {
  const busiest = chart.value.data.reduce((top, cell) => cell.value > top.value ? cell : top)
  const hour = String(9 + step % 9).padStart(2, '0')
  label.value = `${Math.floor(step / 9) + 1}일 차 ${hour}:00 집계, 가장 붐비는 곳 ${busiest.y} ${busiest.x}`
})
</script>

<template>
  <UIHeatmapChart v-bind="chart" label="시간대별 구역 이용자" value-label="이용자 (명)" :animate="{ update: true }" />
</template>
