<script setup lang="ts">
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 문서 앱은 차트 시각을 한국 시간으로 표시하므로 상태 문구도 같은 시간대로 맞춥니다.
const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
const visible = 12
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })

// 10분마다 마감되는 요청 집계입니다. 같은 시각은 언제나 같은 값을 냅니다.
function requests(index: number) {
  return Math.round(52 + 18 * Math.sin(index / 3) + 11 * Math.sin(index * 1.7))
}

const last = computed(() => 5 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const series = computed(() => ({
  label: '요청 건수',
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => {
    const index = first.value + offset
    return { id: index, time: start + index * interval, requests: requests(index) }
  }),
  // 최근 12개 구간을 보여 주고, 새 집계가 오른쪽에 붙으면 범위가 함께 밀립니다.
  x: { field: 'time', scale: 'temporal', domain: {
    kind: 'temporal', minimum: start + first.value * interval, maximum: start + (first.value + visible - 1) * interval,
  } },
  y: { field: 'requests', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
} as const))

watchEffect(() => {
  label.value = `${clock.format(start + last.value * interval)} 집계 추가, 최근 ${last.value - first.value + 1}개 구간 표시`
})
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '10분마다 추가되는 요청 건수' }" :series :animate="{ update: true }" />
</template>
