<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const spokes = ['속도', '화질', '소음', '사용성', '절전'].map(name => ({ id: name, label: name }))
const visible = 4

const models = ['루미 P3', '노바 빔', '아우라 미니', '스텔라 홈', '포커스 S7', '오르빗 라이트', '비바 큐브', '하이라 4K']

// Projector candidates arrive as they finish testing; the same model always gives the same results.
function candidate(index: number) {
  const model = index % models.length
  const id = `candidate-${index}`
  return {
    id, label: models[model]!, fill: true,
    values: spokes.map(({ id: spokeID }, spoke) => ({
      id: `${id}-${spokeID}`, spokeID, value: Math.round(68 + 18 * Math.sin(model * 2.1 + spoke * 1.3) + 8 * Math.sin(model * 0.7 + spoke * 2.9)),
    })),
  }
}

// Compare the four latest candidates. A new candidate takes the slot of the one that left, so the others keep their colors.
const first = computed(() => Math.max(0, step - visible + 1))
const chart = computed(() => createChartData('radar', {
  data: {
    spokes, domain: { minimum: 0, maximum: 100 },
    series: Array.from({ length: step - first.value + 1 }, (_, offset) => first.value + offset)
      .sort((left, right) => left % visible - right % visible).map(candidate),
  },
}))

watchEffect(() => {
  label.value = `${models[step % models.length]} 추가, 프로젝터 ${step - first.value + 1}대 비교`
})
</script>

<template>
  <UIRadarChart v-bind="chart" label="프로젝터 후보별 시험 결과" :animate="{ update: true }" />
</template>
