<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Column names are times in Korea Standard Time.
const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
const visible = 8
const floors = ['4층', '3층', '2층', '1층']
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })

// Entries per floor closed every 10 minutes. Lower floors are busier; the same interval always gives the same value.
function entries(floor: number, index: number) {
  return Math.round(24 + 6 * floor + 12 * Math.sin(index / 4 + floor) + 7 * Math.sin(index * 1.3 + floor * 2))
}

const last = computed(() => 2 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const chart = computed(() => {
  const indexes = Array.from({ length: last.value - first.value + 1 }, (_, offset) => first.value + offset)
  const times = indexes.map(index => clock.format(start + index * interval))
  return createChartData('heatmap', {
    data: floors.flatMap((y, floor) => indexes.map((index, column) => ({
      id: `${floor}-${index}`, x: times[column]!, y, value: entries(floor, index),
    }))),
    // Show the latest 8 intervals; when a new column joins on the right, the oldest column leaves.
    x: { field: 'x', domain: { kind: 'categorical', values: times } },
  })
})

watchEffect(() => {
  label.value = `${clock.format(start + last.value * interval)} 집계 추가, 최근 ${last.value - first.value + 1}개 구간 표시`
})
</script>

<template>
  <UIHeatmapChart v-bind="chart" label="10분마다 추가되는 층별 입장 인원" value-label="입장 (명)" :animate="{ update: true }" />
</template>
