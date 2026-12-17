<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Work records that arrive one day at a time, starting Monday, August 3.
const start = Date.UTC(2026, 7, 3)
const day = 86_400_000
const visible = 35
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })

// About three days in eight, the same work is counted twice and comes in at double the usual amount.
const duplicated = (index: number) => index * 3 % 8 < 3
function completed(index: number) {
  const count = index % 7 >= 5 ? 3 + index % 4 : Math.round(12 + 4 * Math.sin(index / 4) + 3 * Math.sin(index * 1.3))
  return duplicated(index) ? count * 2 : count
}

const last = computed(() => 20 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const chart = computed(() => createChartData('calendar-heatmap', {
  // Once a duplicate is confirmed, that day is cleared from the next record on. Remaining dates stay in the same weekday and week.
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => first.value + offset)
    .filter(index => !duplicated(index) || index === last.value)
    .map(index => ({ date: start + index * day, value: completed(index) })),
}))

watchEffect(() => {
  const today = date.format(start + last.value * day)
  label.value = duplicated(last.value) ? `${today} 기록에서 중복 집계 감지`
    : duplicated(last.value - 1) ? `${date.format(start + (last.value - 1) * day)} 중복 기록 제외, ${today} 기록 추가`
      : `${today} 기록 추가`
})
</script>

<template>
  <UICalendarHeatmap v-bind="chart" label="중복 기록을 정리한 작업 달력" value-label="완료 (건)" :animate="{ update: true }" />
</template>
