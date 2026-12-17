<script setup lang="ts">
import { createChartData, useTemporalFormatter } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const checks = ['백업 확인', '로그 정리', '시스템 점검', '결과 보고', '보안 패치', '디스크 정리', '인증서 갱신', '권한 검토']
// Routine checks follow about every 28 minutes from 09:00 UTC (18:00 in Seoul).
const origin = Date.UTC(2026, 7, 20, 9)
const stride = 28
// Show times in the zone the chart axis uses: the app's temporal provider, or UTC without one.
const temporal = useTemporalFormatter()
const clock = computed(() => new Intl.DateTimeFormat('ko-KR', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: temporal.value?.timeZone ?? 'UTC',
}))

// The same check number always has the same start and end times.
function check(index: number) {
  const start = index * stride + Math.round(4 * Math.sin(index * 1.9))
  const end = start + Math.round(38 + 6 * Math.sin(index * 0.7) + 3 * Math.sin(index * 2.3))
  return { id: index, lane: checks[index % checks.length]!, start: origin + start * 60_000, end: origin + end * 60_000 }
}

// Each step the earliest check finishes and leaves; every third step books the next three checks.
const batch = computed(() => 3 * Math.floor(step / 3))
const chart = computed(() => createChartData('interval', {
  data: Array.from({ length: batch.value + 4 - step }, (_, offset) => check(step + offset)),
}))
// Move the time range only when checks are booked, so the remaining bars stay put while checks leave.
const timeDomain = computed(() => {
  const minimum = origin + (batch.value * stride - 5) * 60_000
  return { kind: 'temporal', minimum, maximum: minimum + 140 * 60_000 } as const
})

watchEffect(() => {
  const count = batch.value + 4 - step
  if (step === 0) {
    label.value = `점검 ${count}건 예약`
    return
  }
  const done = check(step - 1)
  label.value = `${clock.value.format(done.end)} ${done.lane} 완료, ${step === batch.value ? '다음 점검 3건 예약' : `남은 점검 ${count}건`}`
})
</script>

<template>
  <UIIntervalChart v-bind="chart" label="진행 중인 정기 점검 일정"
    :time-axis="{ label: '시간', domain: timeDomain }"
    :animate="{ update: true }" />
</template>
