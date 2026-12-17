<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const visible = 8
const shifts = ['오전', '점심', '오후', '야간']
const volume = [75, 105, 190, 85]
// From August 12, 2026, four shifts close in turn each day.
function shift(index: number) {
  const date = new Date(Date.UTC(2026, 7, 12 + Math.floor(index / 4)))
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()} ${shifts[index % 4]}`
}
// Volume differs by shift and varies a little by day; the error rate rises with volume.
function closing(index: number) {
  const throughput = Math.round(volume[index % 4]! * (0.85 + 0.15 * Math.sin(Math.floor(index / 4) * 1.7)) + 10 * Math.sin(index * 2.3))
  const errors = 0.25 + 2 * (throughput / 220) ** 2 + 0.2 * Math.sin(index * 1.1)
  return { id: index, x: shift(index), throughput, errors: Math.round(errors * 10) / 10 }
}

const last = computed(() => 1 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
// Show the shifts of the last two days; when a new shift joins on the right, the oldest leaves.
const chart = computed(() => createChartData('combo', {
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => closing(first.value + offset)),
  series: [
    { field: 'throughput', kind: 'bar', label: '처리량' },
    { field: 'errors', kind: 'line', axis: 'secondary', label: '오류율' },
  ],
}))

watchEffect(() => {
  label.value = `${shift(last.value)} 마감 추가, 최근 ${last.value - first.value + 1}개 교대조 표시`
})
</script>

<template>
  <UIComboChart v-bind="chart" label="마감 교대조별 처리량과 오류율"
    :y="{ unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 220 } }"
    :secondary-y="{ unit: '%', domain: { kind: 'numeric', minimum: 0, maximum: 3 } }" :animate="{ update: true }" />
</template>
