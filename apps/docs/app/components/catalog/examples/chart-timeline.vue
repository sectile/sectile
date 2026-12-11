<script setup lang="ts">
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 문서 앱은 차트 시각을 한국 시간으로 표시하므로 상태 문구도 같은 시간대로 맞춥니다.
const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })

// 늦게 도착한 로그와 중복 제거가 반영될 때마다 같은 다섯 시각의 집계가 정정됩니다. 같은 정정 차수는 언제나 같은 값을 냅니다.
function requests(index: number) {
  return Math.round(55 + 20 * Math.sin(step * 0.9 + index * 1.4) + 9 * Math.sin(step * 2.3 + index * 0.7))
}

const series = computed(() => ({
  label: '요청 건수',
  data: Array.from({ length: 5 }, (_, id) => ({ id, time: start + id * interval, requests: requests(id) })),
  x: { field: 'time', scale: 'temporal', ticks: 5 },
  y: { field: 'requests', domain: { kind: 'numeric', minimum: 0, maximum: 100 }, label: '요청', unit: '건' },
} as const))

watchEffect(() => {
  const peak = series.value.data.reduce((top, item) => item.requests > top.requests ? item : top)
  label.value = `${step + 1}차 정정, 가장 많은 시각 ${clock.format(peak.time)} ${peak.requests}건`
})
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '시각별 요청 건수 정정' }" :series :animate="{ update: true }" />
</template>
