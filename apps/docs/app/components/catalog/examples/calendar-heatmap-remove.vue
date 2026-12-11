<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 8월 3일 월요일부터 하루씩 들어오는 작업 기록입니다.
const start = Date.UTC(2026, 7, 3)
const day = 86_400_000
const visible = 35
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'UTC' })

// 여덟 날에 세 번꼴로 같은 작업이 두 번 집계되어 평소의 두 배로 들어옵니다.
const duplicated = (index: number) => index * 3 % 8 < 3
function completed(index: number) {
  const count = index % 7 >= 5 ? 3 + index % 4 : Math.round(12 + 4 * Math.sin(index / 4) + 3 * Math.sin(index * 1.3))
  return duplicated(index) ? count * 2 : count
}

const last = computed(() => 20 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const chart = computed(() => createChartData('calendar-heatmap', {
  // 중복이 확인되면 다음 기록부터 그날을 비웁니다. 남은 날짜는 같은 요일과 주차에 머뭅니다.
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => first.value + offset)
    .filter(index => !duplicated(index) || index === last.value)
    .map(index => ({ date: start + index * day, value: completed(index) })),
}))

watchEffect(() => {
  const today = date.format(start + last.value * day)
  label.value = duplicated(last.value) ? `${today} 기록에서 중복 집계 감지`
    : duplicated(last.value - 1) ? `${date.format(start + (last.value - 1) * day)} 중복 기록 제외, ${today} 기록 추가`
      : `${today} 기록 추가`
})
</script>

<template>
  <UICalendarHeatmap v-bind="chart" label="중복 기록을 정리한 작업 달력" value-label="완료 (건)" :animate="{ update: true }" />
</template>
