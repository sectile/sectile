<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const services = ['검색', '결제', '주문', '알림']
// Each service's load rises and falls on its own cycle. Higher load means more requests, slower responses and lower availability.
function load(service: number) {
  return 0.5 + 0.32 * Math.sin(step * 0.7 + service * 1.6) + 0.15 * Math.sin(step * 1.9 + service)
}

const chart = computed(() => createChartData('scatter', {
  data: services.map((id, service) => {
    const value = load(service)
    return { id, x: Math.round(55 + 130 * value ** 1.5), y: Math.round((99.9 - 1.7 * value ** 2) * 100) / 100, requests: Math.round(250 + 1300 * value) }
  }),
  x: { label: '응답 시간', unit: 'ms', domain: { kind: 'numeric', minimum: 40, maximum: 200 } },
  y: { label: '가용성', unit: '%', domain: { kind: 'numeric', minimum: 98, maximum: 100 } },
  size: { field: 'requests', maximumRadius: 22, domainMaximum: 1600 },
}))

watchEffect(() => {
  const slowest = chart.value.data.reduce((top, point) => point.x > top.x ? point : top)
  label.value = `${String((9 + step) % 24).padStart(2, '0')}:00 상태, 응답이 가장 느린 서비스 ${slowest.id} ${slowest.x}ms`
})
</script>

<template>
  <UIScatterChart v-bind="chart" label="시간대별 서비스 상태" :animate="{ update: true }" />
</template>
