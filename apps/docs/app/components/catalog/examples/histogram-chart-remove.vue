<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Each step brings one batch of requests; the same batch always gives the same values.
function valid(index: number) {
  const center = 40 + 5 * Math.sin(index * 0.8)
  return Array.from({ length: 5 }, (_, sample) =>
    Math.round(center + 13 * Math.sin(sample * 2.4 + index * 1.3) + 5 * Math.sin(sample * 1.1 + index * 0.4)))
}
// Every batch mixes in retries (around 80 ms) and timeouts (110 ms or more).
function slow(index: number) {
  return Array.from({ length: 1 + index % 3 }, (_, sample) =>
    Math.round((sample % 2 ? 114 : 80) + 6 * Math.sin(sample * 2.1 + index * 1.7)))
}

// Show the latest three batches; slow observations leave the count one step after they are confirmed.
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
