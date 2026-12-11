<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 문서 앱은 차트 시각을 한국 시간으로 표시하므로 상태 문구도 같은 시간대로 맞춥니다.
const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })
const racks = ['A', 'B', 'C', 'D']
const aisles = ['앞 통로', '중앙 통로', '뒤 통로']

// 10분마다 센서 12개의 온도를 받습니다. 같은 기록 차수는 언제나 같은 값을 냅니다.
function temperature(id: number) {
  return Math.round((20 + 4 * Math.sin(id * 1.9) + 2.5 * Math.sin(step * 0.6 + id) + Math.sin(step * 1.7 + id * 2.3)) * 10) / 10
}
// 기록마다 센서 하나가 오류를 내고, 세 번의 기록 동안 빠졌다가 복구됩니다.
const failedAt = (at: number) => (at * 5 + 1) % 12
const excluded = computed(() => new Set(
  Array.from({ length: Math.min(step, 3) }, (_, offset) => failedAt(step - offset)),
))

const chart = computed(() => createChartData('heatmap', {
  data: Array.from({ length: 12 }, (_, id) => ({
    id, x: racks[id % 4]!, y: aisles[Math.floor(id / 4)]!, value: temperature(id),
  })).filter(({ id }) => !excluded.value.has(id)),
  // 축을 고정해서 기록이 빠진 센서 위치만 비워 둡니다.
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
