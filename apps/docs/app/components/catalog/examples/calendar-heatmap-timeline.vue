<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Completed work over 5 weeks, starting Monday, August 3.
const start = Date.UTC(2026, 7, 3)
const weekday = new Intl.DateTimeFormat('ko-KR', { weekday: 'long', timeZone: 'UTC' })

// The count for the same date changes whenever a late record or a correction is applied. The same tally round always yields the same value.
function completed(day: number) {
  const weekend = day % 7 >= 5 ? 0.35 : 1
  return Math.round(weekend * (24 + 6 * Math.sin(day * 0.9) + 7 * Math.sin(step * 0.8 + day * 0.45) + 4 * Math.sin(step * 1.9 + day * 1.7)))
}

const chart = computed(() => createChartData('calendar-heatmap', {
  data: Array.from({ length: 35 }, (_, day) => ({ date: start + day * 86_400_000, value: completed(day) })),
}))

watchEffect(() => {
  const totals = Array.from({ length: 7 }, (_, day) => chart.value.data
    .filter((_, index) => index % 7 === day).reduce((sum, { value }) => sum + value, 0))
  const busiest = totals.indexOf(Math.max(...totals))
  label.value = `${step + 1}차 집계, 완료가 가장 많은 요일 ${weekday.format(start + busiest * 86_400_000)}`
})
</script>

<template>
  <UICalendarHeatmap v-bind="chart" label="같은 날짜에 다시 집계한 작업 기록" value-label="완료 작업 (건)" :animate="{ update: true }" />
</template>
