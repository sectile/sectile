<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const lanes = ['원인 분석', '복구 작업', '회복 확인', '고객 안내']
// 문서 앱은 차트 시각을 한국 시간으로 표시합니다. 18:00부터 15분 간격으로 새 작업이 잡힙니다.
const origin = Date.UTC(2026, 7, 12, 9)
const stride = 15
const visible = 8
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })

// 한번 잡힌 작업의 시작과 종료 시각은 바뀌지 않습니다.
function task(index: number) {
  const start = index * stride + Math.round(3 + 3 * Math.sin(index * 1.7))
  const end = start + Math.round(30 + 10 * Math.sin(index * 0.8) + 5 * Math.sin(index * 2.1))
  return { id: index, lane: lanes[index % lanes.length]!, start: origin + start * 60_000, end: origin + end * 60_000 }
}

const last = computed(() => step + 1)
const first = computed(() => Math.max(0, last.value - visible + 1))
const chart = computed(() => createChartData('interval', {
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => task(first.value + offset)),
}))
// 최근 작업 8개를 보여 주고, 새 작업이 잡히면 시간 범위가 함께 밀립니다. 행 순서는 고정합니다.
const timeDomain = computed(() => {
  const minimum = origin + first.value * stride * 60_000
  return { kind: 'temporal', minimum, maximum: minimum + (visible * stride + 45) * 60_000 } as const
})
const laneDomain = computed(() => ({
  kind: 'categorical', values: lanes.filter(lane => chart.value.data.some(task => task.lane === lane)).reverse(),
} as const))

watchEffect(() => {
  const added = task(last.value)
  label.value = `${clock.format(added.start)} 시작 ${added.lane} 추가, 작업 ${last.value - first.value + 1}개 표시`
})
</script>

<template>
  <UIIntervalChart v-bind="chart" label="표시 중인 장애 대응 작업"
    :time-axis="{ label: '시간', domain: timeDomain }" :lane-axis="{ domain: laneDomain }" :animate="{ update: true }" />
</template>
