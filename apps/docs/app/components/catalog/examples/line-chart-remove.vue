<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const weekdays = ['일', '월', '화', '수', '목', '금', '토']
// One day of measurement finishes per step, starting Monday, August 10, 2026.
function day(index: number) {
  const date = new Date(Date.UTC(2026, 7, 10 + index))
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}(${weekdays[date.getUTCDay()]})`
}
const usage = (index: number) => 42 + 10 * Math.sin(index * 0.9)

// Show the last four days of measurements with forecasts up to three days ahead.
// A measured day drops its upper and lower forecasts, and the forecast range narrows for nearer days.
const measured = computed(() => 3 + step)
const chart = computed(() => createChartData('line', {
  data: Array.from({ length: 7 }, (_, offset) => {
    const index = measured.value - 3 + offset
    const ahead = index - measured.value
    const forecast = ahead > 0
    return {
      id: index,
      day: day(index),
      measured: forecast ? null : Math.round(usage(index) + 5 * Math.sin(index * 2.2)),
      lower: forecast ? Math.round(usage(index) - 4 - 3 * ahead) : null,
      upper: forecast ? Math.round(usage(index) + 4 + 3 * ahead) : null,
    }
  }),
  x: { field: 'day', scale: 'categorical' },
  series: [
    { field: 'measured', label: '실측' },
    { field: 'lower', label: '하한 예측' },
    { field: 'upper', label: '상한 예측' },
  ],
}))

watchEffect(() => {
  const today = day(measured.value)
  label.value = step === 0 ? `${today}까지 실측, 이후 3일은 예측` : `${today} 실측 반영, 그날 예측값 제외`
})
</script>

<template>
  <UILineChart v-bind="chart" label="일별 전력 사용량"
    :y="{ unit: 'kWh', domain: { kind: 'numeric', minimum: 0, maximum: 90 } }" :animate="{ update: true }" />
</template>
