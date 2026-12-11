<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const start = Date.UTC(2026, 11, 6)
const day = 24 * 60 * 60_000
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' })
// 같은 날짜의 예상 강수량은 언제나 같은 값을 냅니다.
function rainfall(index: number) {
  const lower = Math.max(0, Math.round(6 + 4 * Math.sin(index * 0.9) + 2 * Math.sin(index * 0.4)))
  return { lower, upper: lower + Math.round(8 + 3 * Math.sin(index * 1.4)) }
}

// 한 단계마다 하루가 지나 그날의 예보를 지웁니다. 사흘마다 새 예보 사흘치가 발표됩니다.
const issued = computed(() => Math.floor(step / 3) * 3)
const last = computed(() => issued.value + 4)
const chart = computed(() => createChartData('band', {
  data: Array.from({ length: last.value - step + 1 }, (_, offset) => {
    const index = step + offset
    return { id: index, date: start + index * day, ...rainfall(index) }
  }),
  // 발표 사이에는 범위를 유지해서 지난 날짜가 비는 것을 보여 줍니다.
  x: { field: 'date', scale: 'temporal', label: '관측일', domain: {
    kind: 'temporal', minimum: start + issued.value * day, maximum: start + last.value * day,
  } },
}))

watchEffect(() => {
  const passed = `${date.format(start + (step - 1) * day)} 예보 제거`
  label.value = step === 0 ? `${date.format(start)}부터 ${chart.value.data.length}일 예보`
    : step % 3 === 0 ? `${passed}, 새 예보 3일 추가` : `${passed}, ${chart.value.data.length}일 남음`
})
</script>

<template>
  <UIBandChart v-bind="chart" label="남은 날짜의 예상 강수량"
    :y="{ label: '강수량', unit: 'mm', domain: { kind: 'numeric', minimum: 0, maximum: 25 }, ticks: 6 }" :animate="{ update: true }" />
</template>
