<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Each step brings one batch of response time records; the same batch always gives the same values.
const sizes = [8, 6, 5, 7]
function batch(index: number) {
  const center = 58 + 6 * Math.sin(index * 0.9) + 4 * Math.sin(index * 2.3)
  return Array.from({ length: sizes[index % sizes.length]! }, (_, sample) =>
    Math.round(center + 14 * Math.sin(sample * 2.4 + index * 1.1) + 6 * Math.sin(sample * 1.3 + index * 0.5)))
}

// Sum the latest three batches; when a new batch arrives, the oldest leaves.
const recent = 3
const first = computed(() => Math.max(0, step - recent + 1))
const chart = computed(() => createChartData('histogram', {
  data: Array.from({ length: step - first.value + 1 }, (_, offset) => batch(first.value + offset)).flat(),
}))

watchEffect(() => {
  label.value = `${step + 1}번째 묶음 ${batch(step).length}건 추가, 최근 ${step - first.value + 1}묶음 ${chart.value.data.length}건 집계`
})
</script>

<template>
  <UIHistogramChart v-bind="chart" label="수집한 요청의 응답 시간 분포" :bin-width="10" :x-axis="{ unit: 'ms' }"
    :y-axis="{ label: '빈도', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 12 } }" :animate="{ update: true }" />
</template>
