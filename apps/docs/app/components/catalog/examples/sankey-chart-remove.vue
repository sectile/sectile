<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const channels = ['전화', '이메일', '웹', '채팅', '앱']
const resolutions = ['온라인 지원', '방문 지원', '원격 지원']

// 접수 경로와 처리 방법의 조합 15개를 차례로 운영합니다. 같은 경로 번호는 언제나 같은 조합과 건수를 냅니다.
function route(index: number) {
  const cycle = index % 15
  return {
    id: `route-${index}`, source: channels[cycle % 5]!, target: resolutions[(cycle % 5 + Math.floor(cycle / 5)) % 3]!,
    weight: Math.round(38 + 10 * Math.sin(index * 1.4) + 5 * Math.sin(index * 2.6)),
  }
}

// 단계마다 가장 오래된 경로가 중단되고, 세 단계마다 새 경로 3개가 열립니다. 남은 경로의 건수는 그대로입니다.
const batch = computed(() => 3 * Math.floor(step / 3))
const links = computed(() => Array.from({ length: batch.value + 5 - step }, (_, offset) => route(step + offset)))
const chart = computed(() => createChartData('sankey', {
  data: {
    stages: [
      { id: 'request', nodes: channels.filter(id => links.value.some(({ source }) => source === id)).map(id => ({ id })) },
      { id: 'resolution', nodes: resolutions.filter(id => links.value.some(({ target }) => target === id)).map(id => ({ id })) },
    ],
    links: links.value,
  },
}))

watchEffect(() => {
  if (step === 0) {
    label.value = `지원 경로 ${links.value.length}개 운영`
    return
  }
  const { source, target } = route(step - 1)
  label.value = `${source}에서 ${target} 경로 중단, ${step === batch.value ? '새 경로 3개 개설' : `경로 ${links.value.length}개 운영`}`
})
</script>

<template>
  <UISankeyChart v-bind="chart" label="운영 중인 고객 지원 경로" :animate="{ update: true }" />
</template>
