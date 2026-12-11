<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 매일 다음 7일의 일 평균기온 예보를 다시 발표합니다. 한 단계가 하루입니다.
const start = Date.UTC(2026, 11, 14)
const day = 24 * 60 * 60_000
const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' })
// 실제 기온과, 먼 예보가 그날을 얼마나 빗나가는지입니다. 같은 날짜는 언제나 같은 값을 냅니다.
const observed = (index: number) => -1 + 2.5 * Math.sin(index * 0.9) + 2 * Math.sin(index * 0.37)
const missed = (index: number) => 3 * Math.sin(index * 1.7)

const chart = computed(() => createChartData('band', {
  data: Array.from({ length: 7 }, (_, lead) => {
    const index = step + lead
    // 날짜가 가까워질수록 빗나간 정도가 줄고 범위도 좁아집니다.
    const expected = observed(index) + missed(index) * lead / 6
    const spread = 1 + lead * 0.85
    return { id: index, date: start + index * day, lower: expected - spread, upper: expected + spread }
  }),
  x: { field: 'date', scale: 'temporal', label: '날짜' },
}))

watchEffect(() => {
  const coldest = chart.value.data.reduce((low, row) => row.lower + row.upper < low.lower + low.upper ? row : low)
  label.value = `${date.format(start + step * day)} 발표, 가장 추운 날 ${date.format(coldest.date)} 약 ${Math.round((coldest.lower + coldest.upper) / 2)}°C`
})
</script>

<template>
  <UIBandChart v-bind="chart" label="한 주의 일 평균기온 예보 범위"
    :y="{ label: '평균기온', unit: '°C', domain: { kind: 'numeric', minimum: -15, maximum: 15 }, ticks: 7 }"
    :animate="{ update: true }" />
</template>
