<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 문서 앱은 차트 시각을 한국 시간으로 표시하므로 열 이름도 같은 시간대로 맞춥니다.
const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
const visible = 8
const floors = ['4층', '3층', '2층', '1층']
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })

// 10분마다 마감되는 층별 입장 인원입니다. 아래층일수록 붐비고, 같은 구간은 언제나 같은 값을 냅니다.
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
    // 최근 8개 구간을 보여 주고, 새 구간이 오른쪽 열로 붙으면 가장 오래된 열이 빠집니다.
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
