<script setup lang="ts">
import { createChartData, useTemporalFormatter } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const lanes = ['원인 분석', '복구 작업', '회복 확인']
// An incident response that started at 09:00 UTC (18:00 in Seoul).
const origin = Date.UTC(2026, 7, 12, 9)
// Show times in the zone the chart axis uses: the app's temporal provider, or UTC without one.
const temporal = useTemporalFormatter()
const clock = computed(() => new Intl.DateTimeFormat('ko-KR', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: temporal.value?.timeZone ?? 'UTC',
}))

// Each schedule revision changes the expected minutes per task; the same revision always gives the same schedule.
function minutes(lane: number) {
  const wave = 0.6 * Math.sin(step * 0.9 + lane * 2.1) + 0.4 * Math.sin(step * 2.3 + lane)
  return Math.round([20, 30, 18][lane]! + [8, 12, 6][lane]! * wave)
}

// Each task starts two minutes after the previous one ends.
const chart = computed(() => {
  let end = -2
  return createChartData('interval', {
    data: lanes.map((lane, id) => {
      const start = end + 2
      end = start + minutes(id)
      return { id, lane, start: origin + start * 60_000, end: origin + end * 60_000 }
    }),
  })
})

watchEffect(() => {
  label.value = `${step + 1}차 조정, 회복 확인 ${clock.value.format(chart.value.data.at(-1)!.end)} 종료 예정`
})
</script>

<template>
  <UIIntervalChart v-bind="chart" label="장애 대응 작업 일정" :time-axis="{ label: '시간', domain: { kind: 'temporal', minimum: origin, maximum: origin + 6_000_000 } }"
    :lane-axis="{ domain: { kind: 'categorical', values: [...lanes].reverse() } }" :animate="{ update: true }" />
</template>
