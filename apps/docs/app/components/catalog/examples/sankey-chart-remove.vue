<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const channels = ['전화', '이메일', '웹', '채팅', '앱']
const resolutions = ['온라인 지원', '방문 지원', '원격 지원']

// Fifteen pairs of intake channel and handling method run in turn; the same path number always gives the same pair and count.
function route(index: number) {
  const cycle = index % 15
  return {
    id: `route-${index}`, source: channels[cycle % 5]!, target: resolutions[(cycle % 5 + Math.floor(cycle / 5)) % 3]!,
    weight: Math.round(38 + 10 * Math.sin(index * 1.4) + 5 * Math.sin(index * 2.6)),
  }
}

// Each step stops the oldest path; every third step opens three new paths. The remaining paths keep their counts.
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
