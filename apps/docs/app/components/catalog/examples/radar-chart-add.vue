<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const spokes = ['속도', '화질', '소음', '사용성', '절전'].map(name => ({ id: name, label: name }))
const visible = 4

// 시험을 마친 후보가 차례로 들어옵니다. 같은 후보 번호는 언제나 같은 시험 결과를 냅니다.
function candidate(index: number) {
  const id = `candidate-${index}`
  return {
    id, label: `후보 ${index + 1}`, fill: true,
    values: spokes.map(({ id: spokeID }, spoke) => ({
      id: `${id}-${spokeID}`, spokeID, value: Math.round(68 + 18 * Math.sin(index * 2.1 + spoke * 1.3) + 8 * Math.sin(index * 0.7 + spoke * 2.9)),
    })),
  }
}

// 최근 후보 4개를 비교합니다. 새 후보는 빠진 후보의 순서를 이어받아 남은 후보의 색이 바뀌지 않습니다.
const first = computed(() => Math.max(0, step - visible + 1))
const chart = computed(() => createChartData('radar', {
  data: {
    spokes, domain: { minimum: 0, maximum: 100 },
    series: Array.from({ length: step - first.value + 1 }, (_, offset) => first.value + offset)
      .sort((left, right) => left % visible - right % visible).map(candidate),
  },
}))

watchEffect(() => {
  label.value = `후보 ${step + 1} 추가, 후보 ${step - first.value + 1}개 비교`
})
</script>

<template>
  <UIRadarChart v-bind="chart" label="제품 후보별 시험 결과" :animate="{ update: true }" />
</template>
