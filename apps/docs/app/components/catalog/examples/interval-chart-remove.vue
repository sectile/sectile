<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const checks = ['백업 확인', '로그 정리', '시스템 점검', '결과 보고', '보안 패치', '디스크 정리', '인증서 갱신', '권한 검토']
// 문서 앱은 차트 시각을 한국 시간으로 표시합니다. 18:00부터 약 28분 간격으로 정기 점검이 이어집니다.
const origin = Date.UTC(2026, 7, 20, 9)
const stride = 28
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })

// 점검 번호가 같으면 시작과 종료 시각도 언제나 같습니다.
function check(index: number) {
  const start = index * stride + Math.round(4 * Math.sin(index * 1.9))
  const end = start + Math.round(38 + 6 * Math.sin(index * 0.7) + 3 * Math.sin(index * 2.3))
  return { id: index, lane: checks[index % checks.length]!, start: origin + start * 60_000, end: origin + end * 60_000 }
}

// 단계마다 가장 먼저 시작한 점검이 끝나 빠지고, 세 단계마다 다음 점검 3건이 예약됩니다.
const batch = computed(() => 3 * Math.floor(step / 3))
const chart = computed(() => createChartData('interval', {
  data: Array.from({ length: batch.value + 4 - step }, (_, offset) => check(step + offset)),
}))
// 예약이 들어올 때만 시간 범위를 옮겨서, 점검이 빠지는 동안 남은 막대는 제자리에 있습니다.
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
  label.value = `${clock.format(done.end)} ${done.lane} 완료, ${step === batch.value ? '다음 점검 3건 예약' : `남은 점검 ${count}건`}`
})
</script>

<template>
  <UIIntervalChart v-bind="chart" label="진행 중인 정기 점검 일정"
    :time-axis="{ label: '시간', domain: timeDomain }"
    :animate="{ update: true }" />
</template>
