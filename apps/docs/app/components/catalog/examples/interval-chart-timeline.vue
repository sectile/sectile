<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const lanes = ['원인 분석', '복구 작업', '회복 확인']
// 문서 앱은 차트 시각을 한국 시간으로 표시합니다. 18:00에 시작한 장애 대응입니다.
const origin = Date.UTC(2026, 7, 12, 9)
const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })

// 일정을 조정할 때마다 작업별 예상 소요 시간(분)이 달라집니다. 같은 조정 차수는 언제나 같은 일정을 냅니다.
function minutes(lane: number) {
  const wave = 0.6 * Math.sin(step * 0.9 + lane * 2.1) + 0.4 * Math.sin(step * 2.3 + lane)
  return Math.round([20, 30, 18][lane]! + [8, 12, 6][lane]! * wave)
}

// 작업은 앞 작업이 끝나고 2분 뒤에 이어서 시작합니다.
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
  label.value = `${step + 1}차 조정, 회복 확인 ${clock.format(chart.value.data.at(-1)!.end)} 종료 예정`
})
</script>

<template>
  <UIIntervalChart v-bind="chart" label="장애 대응 작업 일정" :time-axis="{ label: '시간', domain: { kind: 'temporal', minimum: origin, maximum: origin + 6_000_000 } }"
    :lane-axis="{ domain: { kind: 'categorical', values: [...lanes].reverse() } }" :animate="{ update: true }" />
</template>
