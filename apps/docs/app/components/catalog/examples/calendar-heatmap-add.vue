<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Review records that close one week at a time, starting Monday, August 3.
const start = Date.UTC(2026, 7, 3)
const day = 86_400_000
const visible = 6
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })

// Reviews are rare on weekends. The same date always yields the same value.
function reviews(index: number) {
  return index % 7 >= 5 ? index % 3 : Math.round(7 + 3 * Math.sin(index / 5) + 3 * Math.sin(index * 1.7))
}

const last = computed(() => 1 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const chart = computed(() => createChartData('calendar-heatmap', {
  // When a week closes, its 7 days attach as a new week column, and the oldest week drops once more than 6 recent weeks are shown.
  data: Array.from({ length: (last.value - first.value + 1) * 7 }, (_, offset) => {
    const index = first.value * 7 + offset
    return { date: start + index * day, value: reviews(index) }
  }),
}))

watchEffect(() => {
  label.value = `${date.format(start + last.value * 7 * day)} 주 기록 추가, 최근 ${last.value - first.value + 1}주 표시`
})
</script>

<template>
  <UICalendarHeatmap v-bind="chart" label="주차별 검토 완료 기록" value-label="완료 (건)" :animate="{ update: true }" />
</template>
