<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 아래 수염, 1사분위수, 중앙값, 3사분위수, 위 수염입니다.
type Summary = readonly [number, number, number, number, number]
// 결제는 개선 전 분포에서 안정된 분포로 주마다 좁아지고, 목록 조회와 검색은 평소 수준을 유지합니다.
const apis = [
  { id: 'list', category: '목록 조회', before: [38, 52, 61, 74, 96], settled: [38, 52, 61, 74, 96] },
  { id: 'search', category: '검색', before: [70, 102, 118, 136, 168], settled: [70, 102, 118, 136, 168] },
  { id: 'checkout', category: '결제', before: [64, 88, 121, 214, 352], settled: [54, 76, 96, 114, 150] },
] as const
// 주마다 트래픽에 따라 조금씩 흔들립니다. 같은 주차는 언제나 같은 값을 냅니다.
function weekly(before: Summary, settled: Summary, api: number) {
  const remaining = 0.6 ** step
  const scale = 1 + 0.03 * Math.sin(step * 1.1 + api * 2)
  const shift = 1.5 * Math.sin(step * 0.43 + api)
  const at = (index: 0 | 1 | 2 | 3 | 4) => Math.round((settled[index] + (before[index] - settled[index]) * remaining) * scale + shift)
  return [at(0), at(1), at(2), at(3), at(4)] as const
}

const chart = computed(() => createChartData('box-plot', {
  data: apis.map(({ id, category, before, settled }, api) => ({ id, category, summary: weekly(before, settled, api) })),
}))

watchEffect(() => {
  const checkout = chart.value.data[2]!.summary
  label.value = `${step ? `개선 ${step}주차` : '개선 전'} 집계, 결제 최댓값 ${checkout[4]}ms`
})
</script>

<template>
  <UIBoxPlotChart v-bind="chart" label="결제 개선 후 주차별 API 응답 시간 분포"
    :value-axis="{ label: '응답 시간', unit: 'ms', domain: { kind: 'numeric', minimum: 0, maximum: 400 }, ticks: 5 }"
    :animate="{ update: true }" />
</template>
