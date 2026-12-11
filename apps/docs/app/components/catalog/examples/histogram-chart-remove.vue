<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 한 단계마다 요청 한 묶음이 들어옵니다. 같은 묶음은 언제나 같은 값을 냅니다.
function valid(index: number) {
  const center = 40 + 5 * Math.sin(index * 0.8)
  return Array.from({ length: 5 }, (_, sample) =>
    Math.round(center + 13 * Math.sin(sample * 2.4 + index * 1.3) + 5 * Math.sin(sample * 1.1 + index * 0.4)))
}
// 묶음마다 재시도(80ms 안팎)와 타임아웃(110ms 이상)이 섞여 들어옵니다.
function slow(index: number) {
  return Array.from({ length: 1 + index % 3 }, (_, sample) =>
    Math.round((sample % 2 ? 114 : 80) + 6 * Math.sin(sample * 2.1 + index * 1.7)))
}

// 최근 세 묶음을 보여 주고, 느린 관측은 확인을 마친 다음 단계에 집계에서 뺍니다.
const first = computed(() => Math.max(0, step - 2))
const chart = computed(() => createChartData('histogram', {
  data: [...Array.from({ length: step - first.value + 1 }, (_, offset) => valid(first.value + offset)).flat(), ...slow(step)],
}))

watchEffect(() => {
  const arrived = `${step + 1}번째 묶음 수집`
  label.value = step === 0 ? `${arrived}, 느린 응답 ${slow(step).length}건 포함` : `${arrived}, 이전 묶음의 느린 응답 ${slow(step - 1).length}건 제외`
})
</script>

<template>
  <UIHistogramChart v-bind="chart" label="유효한 요청의 응답 시간 분포" :bin-width="10" :x-axis="{ unit: 'ms' }"
    :y-axis="{ label: '빈도', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 8 } }" :animate="{ update: true }" />
</template>
