<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const names = ['속도', '정확성', '가용성', '비용', '설치', '보안', '확장성', '지원', '문서화']
// The same metric number always gives the same measured score and target.
function measure(index: number) {
  return {
    id: `measure-${index}`, label: names[index % names.length]!,
    score: Math.round(66 + 20 * Math.sin(index * 2.3) + 8 * Math.sin(index * 0.9)), target: Math.round(78 + 8 * Math.sin(index * 1.1)),
  }
}

// Each step drops the oldest metric from the review; every third step adds three new metrics, so four to six metrics show.
const batch = computed(() => 3 * Math.floor(step / 3))
const chart = computed(() => {
  const measures = Array.from({ length: batch.value + 6 - step }, (_, offset) => measure(step + offset))
  return createChartData('radar', {
    data: {
      spokes: measures.map(({ id, label: name }) => ({ id, label: name })),
      domain: { minimum: 0, maximum: 100 },
      series: [
        { id: 'service', label: '측정 점수', fill: true, values: measures.map(({ id: spokeID, score: value }) => ({ id: `service-${spokeID}`, spokeID, value })) },
        { id: 'target', label: '목표 점수', values: measures.map(({ id: spokeID, target: value }) => ({ id: `target-${spokeID}`, spokeID, value })) },
      ],
    },
  })
})

watchEffect(() => {
  const count = chart.value.data.spokes.length
  label.value = step === 0 ? `지표 ${count}개로 평가`
    : `${measure(step - 1).label} 제외, ${step === batch.value ? '새 지표 3개 반영' : `지표 ${count}개로 평가`}`
})
</script>

<template>
  <UIRadarChart v-bind="chart" label="운영 평가에 포함된 지표" :animate="{ update: true }" />
</template>
