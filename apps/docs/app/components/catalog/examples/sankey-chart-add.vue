<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const warehouses = ['서부 창고', '동부 창고', '남부 창고', '북부 창고', '중부 창고']
const methods = ['직접 배송', '택배', '새벽 배송', '퀵 배송']
const visible = 6

// 창고와 배송 방법의 조합 20개를 차례로 연결합니다. 같은 경로 번호는 언제나 같은 조합과 물량을 냅니다.
function route(index: number) {
  const cycle = index % 20
  return {
    id: `route-${index}`, source: warehouses[cycle % 5]!, target: methods[(cycle % 5 + Math.floor(cycle / 5)) % 4]!,
    weight: Math.round(40 + 12 * Math.sin(index * 1.3) + 6 * Math.sin(index * 2.7)),
  }
}

// 최근 연결된 경로 6개를 보여 주고, 새 경로가 연결되면 가장 오래된 경로가 빠집니다.
const last = computed(() => step + 1)
const links = computed(() => {
  const first = Math.max(0, last.value - visible + 1)
  return Array.from({ length: last.value - first + 1 }, (_, offset) => route(first + offset))
})
// 연결된 경로가 있는 창고와 배송 방법만 노드로 나타납니다.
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
