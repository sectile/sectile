<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const spokes = ['속도', '정확성', '안정성', '사용성', '응답성'].map(name => ({ id: name, label: name }))
const target = 80
// Scores per metric are measured again every week; the same week always gives the same scores.
const scores = computed(() => spokes.map((_, index) =>
  Math.round(70 + 15 * Math.sin(step * 0.6 + index * 1.4) + 8 * Math.sin(step * 1.7 + index * 2.3))))
const chart = computed(() => createChartData('radar', {
  data: {
    spokes, domain: { minimum: 0, maximum: 100 },
    series: [
      { id: 'observed', label: '서비스 점수', fill: true, values: spokes.map(({ id: spokeID }, index) => ({ id: `score-${index}`, spokeID, value: scores.value[index]! })) },
      { id: 'target', label: '목표 점수', values: spokes.map(({ id: spokeID }, index) => ({ id: `target-${index}`, spokeID, value: target })) },
    ],
  },
}))

watchEffect(() => {
  const lowest = Math.min(...scores.value)
  const met = scores.value.filter(score => score >= target).length
  label.value = `${step + 1}주차, 목표 달성 ${met}개, 가장 낮은 지표 ${spokes[scores.value.indexOf(lowest)]!.label} ${lowest}점`
})
</script>

<template>
  <UIRadarChart v-bind="chart" label="주차별 서비스 지표와 목표 점수" :animate="{ update: true }" />
</template>
