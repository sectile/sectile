<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const channels = ['검색', '추천', '직접 방문', '캠페인']
// 경로마다 오르내리는 주기가 달라서 전체 방문이 늘어도 비중은 제각각 움직입니다. 같은 달은 언제나 같은 값을 냅니다.
function visits(channel: number) {
  return Math.round(80 + 45 * Math.sin(step * 0.9 + channel * 1.7) + 20 * Math.sin(step * 0.37 + channel * 2.9))
}

const chart = computed(() => createChartData('pie', {
  data: channels.map((label, id) => ({ id, label, value: visits(id) })),
}))

watchEffect(() => {
  const month = 3 + step
  const total = chart.value.data.reduce((sum, { value }) => sum + value, 0)
  const top = chart.value.data.reduce((best, slice) => slice.value > best.value ? slice : best)
  label.value = `${2026 + Math.floor(month / 12)}년 ${month % 12 + 1}월 집계, ${top.label} ${Math.round(top.value / total * 100)}%로 가장 많음`
})
</script>

<template>
  <UIPieChart v-bind="chart" label="월별 방문 경로 비중" :inner-radius="0.58" :center="{ label: '전체 방문' }" :animate="{ update: true }" />
</template>
