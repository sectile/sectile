<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const visible = 7
const weekdays = ['일', '월', '화', '수', '목', '금', '토']
// 2026년 8월 10일(월)부터 하루씩 측정이 끝납니다.
function day(index: number) {
  const date = new Date(Date.UTC(2026, 7, 10 + index))
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}(${weekdays[date.getUTCDay()]})`
}
// 주말에는 트래픽이 줄어 응답이 빨라집니다. 같은 날은 언제나 같은 값을 냅니다.
function latency(index: number) {
  const weekend = index % 7 >= 5 ? 35 : 0
  return Math.round(140 + 45 * Math.sin(index * 0.9) + 22 * Math.sin(index * 2.3) - weekend)
}

const last = computed(() => 1 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
// 최근 일주일만 보여 주고, 새 측정이 선 끝에 이어지면 가장 오래된 날이 빠집니다.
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
