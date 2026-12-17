<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Record times are shown in Korea Standard Time.
const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })
const racks = ['A', 'B', 'C', 'D']
const aisles = ['앞 통로', '중앙 통로', '뒤 통로']

// Twelve sensors report a temperature every 10 minutes; the same record always gives the same values.
function temperature(id: number) {
  return Math.round((20 + 4 * Math.sin(id * 1.9) + 2.5 * Math.sin(step * 0.6 + id) + Math.sin(step * 1.7 + id * 2.3)) * 10) / 10
}
// Each record one sensor fails; it stays out for three records and then recovers.
const failedAt = (at: number) => (at * 5 + 1) % 12
const excluded = computed(() => new Set(
  Array.from({ length: Math.min(step, 3) }, (_, offset) => failedAt(step - offset)),
))

const chart = computed(() => createChartData('heatmap', {
  data: Array.from({ length: 12 }, (_, id) => ({
    id, x: racks[id % 4]!, y: aisles[Math.floor(id / 4)]!, value: temperature(id),
  })).filter(({ id }) => !excluded.value.has(id)),
  // Fix the axes so only the positions of missing sensors stay empty.
  x: { field: 'x', domain: { kind: 'categorical', values: racks } },
  y: { field: 'y', domain: { kind: 'categorical', values: aisles } },
}))

watchEffect(() => {
  const time = clock.format(start + step * interval)
  const sensor = failedAt(step)
  label.value = step === 0 ? `${time} 기록, 센서 12개 모두 정상`
    : `${time} 기록, ${aisles[Math.floor(sensor / 4)]} ${racks[sensor % 4]}랙 센서 제외, 빈 셀 ${excluded.value.size}개`
})
</script>

<template>
  <UIHeatmapChart v-bind="chart" label="창고 통로별 온도 기록" value-label="온도 (°C)" :animate="{ update: true }" />
</template>
