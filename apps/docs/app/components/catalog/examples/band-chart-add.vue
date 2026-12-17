<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const start = Date.UTC(2026, 6, 20)
const day = 24 * 60 * 60_000
const visible = 7
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' })
// Each step issues the forecast for one more day; the same date always gives the same values.
function forecast(index: number) {
  const lower = Math.round(18 + 3 * Math.sin(index * 0.8) + 2 * Math.sin(index * 0.31))
  return { lower, upper: lower + Math.round(8 + 3 * Math.sin(index * 1.3)) }
}

const last = computed(() => 2 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const chart = computed(() => createChartData('band', {
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => {
    const index = first.value + offset
    return { id: index, date: start + index * day, ...forecast(index) }
  }),
  // Show the latest 7 days; the range shifts when a new date joins on the right.
  x: { field: 'date', scale: 'temporal', label: '예보일', domain: {
    kind: 'temporal', minimum: start + first.value * day, maximum: start + (first.value + visible - 1) * day,
  } },
}))

watchEffect(() => {
  label.value = step === 0 ? `${chart.value.data.length}일 예보 발표`
    : `${date.format(start + last.value * day)} 예보 추가, ${chart.value.data.length}일 범위 표시`
})
</script>

<template>
  <UIBandChart v-bind="chart" label="발표된 날짜별 최저 기온과 최고 기온"
    :y="{ label: '기온', unit: '°C', domain: { kind: 'numeric', minimum: 5, maximum: 35 }, ticks: 4 }" :animate="{ update: true }" />
</template>
