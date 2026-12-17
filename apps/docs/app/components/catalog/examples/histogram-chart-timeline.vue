<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// A deploy runs every hour. Right after it the cache is cold and responses are slow; each 10-minute recount gathers them into faster bins.
const deploy = computed(() => Math.floor(step / 6))
const minutes = computed(() => step % 6 * 10)
// Response times have a long right tail; the same count always gives the same values.
const shape = [-1.2, -1, -0.8, -0.6, -0.45, -0.3, -0.15, 0, 0.2, 0.4, 0.7, 1, 1.5, 2.2]
const observations = computed(() => {
  const settled = 38 + 5 * Math.sin(deploy.value * 1.7)
  const center = settled + (22 + 10 * Math.sin(deploy.value * 2.3)) * 0.5 ** (step % 6)
  const spread = 10 + (center - 33) * 0.2
  return shape.map((offset, index) =>
    Math.min(108, Math.max(20, Math.round(center + offset * spread + 3 * Math.sin(step * 1.3 + index * 2.1)))))
})
// Reference observations at both ends fix the bin range.
const chart = computed(() => createChartData('histogram', { data: [19, ...observations.value, 109] }))

watchEffect(() => {
  const sorted = observations.value.toSorted((left, right) => left - right)
  const median = Math.round((sorted[6]! + sorted[7]!) / 2)
  label.value = `${deploy.value + 1}차 배포 ${minutes.value ? `${minutes.value}분 후` : '직후'}, 중앙값 ${median}ms`
})
</script>

<template>
  <UIHistogramChart v-bind="chart" label="배포 이후 응답 시간 분포" :bin-width="10" :x-axis="{ label: '응답 시간', unit: 'ms' }"
    :y-axis="{ label: '빈도', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 8 } }" :animate="{ update: true }" />
</template>
