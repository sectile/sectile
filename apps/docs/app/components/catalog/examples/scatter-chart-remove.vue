<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const visible = 14
// About three in seven runs are outliers whose success rate dropped sharply under high heat or low voltage.
const outlier = (index: number) => index * 3 % 7 < 3
const kind = (index: number) => index % 2 ? '고온' : '저전압'
function run(index: number) {
  if (outlier(index)) return index % 2 ? { x: 53 + index % 5, y: 58 + index % 7 } : { x: 22 + index % 4, y: 60 + index % 6 }
  const x = Math.round(28 + 8 * Math.sin(index * 1.9) + 3 * Math.sin(index * 0.6))
  return { x, y: Math.round(103 - 0.45 * x + 3 * Math.sin(index * 1.3)) }
}

const last = computed(() => 6 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const chart = computed(() => createChartData('scatter', {
  // Once confirmed, an outlier leaves the distribution from the next run; the axes stay as they are.
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => first.value + offset)
    .filter(index => !outlier(index) || index === last.value)
    .map(index => ({ id: `run-${index}`, ...run(index) })),
  x: { label: '시작 온도', unit: '°C', domain: { kind: 'numeric', minimum: 15, maximum: 60 } },
  y: { label: '처리 성공률', unit: '%', domain: { kind: 'numeric', minimum: 50, maximum: 100 } },
  styles: { byID: new Map(outlier(last.value) ? [[`run-${last.value}`, { point: { fill: '#ad4c42' } }] as const] : []) },
}))

watchEffect(() => {
  const index = last.value
  label.value = outlier(index) ? `시험 ${index + 1}에서 ${kind(index)} 이상치 감지`
    : outlier(index - 1) ? `시험 ${index} 이상치 제외, 시험 ${index + 1} 추가`
      : `시험 ${index + 1} 추가`
})
</script>

<template>
  <UIScatterChart v-bind="chart" label="시험 환경별 처리 성공률" :animate="{ update: true }" />
</template>
