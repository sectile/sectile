<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const areas = ['호스팅', '고객 지원', '제품', '연구']
// The budget per division (in 100 million won) is reallocated every quarter; the same quarter always gives the same allocation.
const budgets = computed(() => areas.map((_, index) =>
  Math.round(25 + 14 * Math.sin(step * 0.8 + index * 1.6) + 6 * Math.sin(step * 1.9 + index * 2.7))))
const chart = computed(() => createChartData('hierarchy', {
  data: [
    { id: 'budget', parentID: null, label: '예산' },
    { id: 'operations', parentID: 'budget', label: '운영' },
    { id: 'product', parentID: 'budget', label: '개발' },
    ...areas.map((area, index) => ({ id: area, parentID: index < 2 ? 'operations' : 'product', label: area, weight: budgets.value[index]! })),
  ],
}))

watchEffect(() => {
  const largest = Math.max(...budgets.value)
  const share = Math.round(largest / budgets.value.reduce((sum, budget) => sum + budget, 0) * 100)
  label.value = `${2026 + Math.floor(step / 4)}년 ${step % 4 + 1}분기, 가장 큰 항목 ${areas[budgets.value.indexOf(largest)]} ${share}%`
})
</script>

<template>
  <UIHierarchyChart v-bind="chart" label="시점별 부문 예산 비중" :animate="{ update: true }" />
</template>
