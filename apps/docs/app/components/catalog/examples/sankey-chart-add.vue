<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const warehouses = ['서부 창고', '동부 창고', '남부 창고', '북부 창고', '중부 창고']
const methods = ['직접 배송', '택배', '새벽 배송', '퀵 배송']
const visible = 6

// Twenty pairs of warehouse and delivery method connect in turn; the same path number always gives the same pair and volume.
function route(index: number) {
  const cycle = index % 20
  return {
    id: `route-${index}`, source: warehouses[cycle % 5]!, target: methods[(cycle % 5 + Math.floor(cycle / 5)) % 4]!,
    weight: Math.round(40 + 12 * Math.sin(index * 1.3) + 6 * Math.sin(index * 2.7)),
  }
}

// Show the six most recently connected paths; when a new path connects, the oldest leaves.
const last = computed(() => step + 1)
const links = computed(() => {
  const first = Math.max(0, last.value - visible + 1)
  return Array.from({ length: last.value - first + 1 }, (_, offset) => route(first + offset))
})
// Only warehouses and delivery methods with a connected path appear as nodes.
const chart = computed(() => createChartData('sankey', {
  data: {
    stages: [
      { id: 'warehouse', nodes: warehouses.filter(id => links.value.some(({ source }) => source === id)).map(id => ({ id })) },
      { id: 'delivery', nodes: methods.filter(id => links.value.some(({ target }) => target === id)).map(id => ({ id })) },
    ],
    links: links.value,
  },
}))

watchEffect(() => {
  const { source, target } = route(last.value)
  label.value = `${source}에서 ${target} 경로 연결, 경로 ${links.value.length}개 표시`
})
</script>

<template>
  <UISankeyChart v-bind="chart" label="창고에서 배송 방법으로 이어지는 경로" :animate="{ update: true }" />
</template>
