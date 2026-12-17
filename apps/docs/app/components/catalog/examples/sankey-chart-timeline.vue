<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const stages = [
  { id: 'source', nodes: [{ id: '검색' }, { id: '추천' }, { id: '캠페인' }] },
  { id: 'result', nodes: [{ id: '가입' }, { id: '이탈' }] },
]
const routes = [['검색', '가입'], ['검색', '이탈'], ['추천', '가입'], ['추천', '이탈'], ['캠페인', '가입'], ['캠페인', '이탈']] as const
// People per path change every week. Sign-up flows move more than drop-off flows; the same week always gives the same values.
function people(week: number, route: number) {
  const [base, swing, ripple] = route % 2 === 0 ? [42, 22, 8] : [18, 8, 4]
  return Math.round(base + swing * Math.sin(week * 0.9 + route * 1.7) + ripple * Math.sin(week * 2.1 + route))
}

const chart = computed(() => createChartData('sankey', {
  data: { stages, links: routes.map(([source, target], id) => ({ id, source, target, weight: people(step, id), label: `${source} 후 ${target}` })) },
}))

watchEffect(() => {
  if (step === 0) {
    label.value = `1주차, 가입 ${routes.reduce((sum, _, route) => sum + (route % 2 === 0 ? people(0, route) : 0), 0)}명`
    return
  }
  const changes = routes.map((_, route) => people(step, route) - people(step - 1, route))
  const growth = Math.max(...changes)
  const [source, target] = routes[changes.indexOf(growth)]!
  label.value = growth > 0 ? `${step + 1}주차, 가장 많이 늘어난 흐름 ${source} 후 ${target} +${growth}명` : `${step + 1}주차, 모든 흐름 감소`
})
</script>

<template>
  <UISankeyChart v-bind="chart" label="주차별 가입 경로 흐름" :animate="{ update: true }" />
</template>
