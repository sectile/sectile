<script setup lang="ts">
import { createChartData, useTemporalFormatter } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const lanes = ['원인 분석', '복구 작업', '회복 확인', '고객 안내']
// A new task is scheduled every 15 minutes from 09:00 UTC (18:00 in Seoul).
const origin = Date.UTC(2026, 7, 12, 9)
const stride = 15
const visible = 8
// Show times in the zone the chart axis uses: the app's temporal provider, or UTC without one.
const temporal = useTemporalFormatter()
const clock = computed(() => new Intl.DateTimeFormat('ko-KR', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: temporal.value?.timeZone ?? 'UTC',
}))

// Once scheduled, a task keeps its start and end times.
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
// Show the latest 8 tasks; the time range shifts when a new task is scheduled. The lane order stays fixed.
const timeDomain = computed(() => {
  const minimum = origin + first.value * stride * 60_000
  return { kind: 'temporal', minimum, maximum: minimum + (visible * stride + 45) * 60_000 } as const
})
const laneDomain = computed(() => ({
  kind: 'categorical', values: lanes.filter(lane => chart.value.data.some(task => task.lane === lane)).reverse(),
} as const))

watchEffect(() => {
  const added = task(last.value)
  label.value = `${clock.value.format(added.start)} 시작 ${added.lane} 추가, 작업 ${last.value - first.value + 1}개 표시`
})
</script>

<template>
  <UIIntervalChart v-bind="chart" label="표시 중인 장애 대응 작업"
    :time-axis="{ label: '시간', domain: timeDomain }" :lane-axis="{ domain: laneDomain }" :animate="{ update: true }" />
</template>
