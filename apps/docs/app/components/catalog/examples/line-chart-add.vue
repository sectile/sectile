<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const visible = 7
const weekdays = ['일', '월', '화', '수', '목', '금', '토']
// One day of measurement finishes per step, starting Monday, August 10, 2026.
function day(index: number) {
  const date = new Date(Date.UTC(2026, 7, 10 + index))
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}(${weekdays[date.getUTCDay()]})`
}
// Traffic drops on weekends, so responses get faster; the same day always gives the same value.
function latency(index: number) {
  const weekend = index % 7 >= 5 ? 35 : 0
  return Math.round(140 + 45 * Math.sin(index * 0.9) + 22 * Math.sin(index * 2.3) - weekend)
}

const last = computed(() => 1 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
// Show only the latest week; when a new measurement extends the line, the oldest day leaves.
const chart = computed(() => createChartData('line', {
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => {
    const index = first.value + offset
    return { id: index, day: day(index), latency: latency(index) }
  }),
  x: { field: 'day', scale: 'categorical' },
  series: [{ field: 'latency', label: '응답 시간' }],
}))

watchEffect(() => {
  label.value = `${day(last.value)} 측정 추가, 최근 ${last.value - first.value + 1}일 표시`
})
</script>

<template>
  <UILineChart v-bind="chart" label="일별 API 응답 시간"
    :y="{ unit: 'ms', domain: { kind: 'numeric', minimum: 0, maximum: 250 } }" :animate="{ update: true }" />
</template>
