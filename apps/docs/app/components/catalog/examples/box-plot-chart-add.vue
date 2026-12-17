<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Each step finishes measuring one test environment; the same environment always gives the same distribution.
const environments = ['데스크톱', '휴대전화', '태블릿', '키오스크', '스마트 TV', '저사양 노트북', '구형 휴대전화', '차량 디스플레이', '사내 단말', '전자책 단말']
function summary(index: number) {
  const median = Math.round(45 + 18 * Math.sin(index * 1.9) + 8 * Math.sin(index * 0.7))
  const lower = Math.round(10 + 4 * Math.sin(index * 1.3))
  const upper = Math.round(14 + 5 * Math.sin(index * 2.1))
  return [
    Math.max(1, median - lower - 12), median - lower, median, median + upper, median + upper + Math.round(15 + 9 * Math.sin(index * 0.9)),
  ] as const
}

// Compare the latest five environments; when more arrive, the first measured one leaves.
const recent = 5
const last = computed(() => step + 1)
const first = computed(() => Math.max(0, last.value - recent + 1))
const chart = computed(() => createChartData('box-plot', {
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => {
    const index = first.value + offset
    return { id: `environment-${index}`, category: environments[index % environments.length]!, summary: summary(index) }
  }),
}))

watchEffect(() => {
  label.value = step === 0 ? `환경 ${chart.value.data.length}개 측정 완료`
    : `${environments[last.value % environments.length]} 측정 추가, 환경 ${chart.value.data.length}개 비교`
})
</script>

<template>
  <UIBoxPlotChart v-bind="chart" label="시험 환경별 첫 화면 표시 시간"
    :value-axis="{ label: '표시 시간', unit: 'ms', domain: { kind: 'numeric', minimum: 0, maximum: 120 }, ticks: 5 }" :animate="{ update: true }" />
</template>
