<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const visible = 16
// Devices arrive as they finish measurement; higher power draw usually means higher throughput.
function device(index: number) {
  const power = Math.round(130 + 55 * Math.sin(index * 2.1) + 18 * Math.sin(index * 0.7))
  return { id: `EQ-${String(index + 1).padStart(3, '0')}`, x: power, y: Math.round(140 + 3.3 * power + 55 * Math.sin(index * 1.37)) }
}

const last = computed(() => 2 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const chart = computed(() => createChartData('scatter', {
  // Show the 16 most recently measured devices; older measurements leave.
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => device(first.value + offset)),
  x: { label: '소비 전력', unit: 'W', domain: { kind: 'numeric', minimum: 50, maximum: 210 } },
  y: { label: '처리량', unit: '건/초', domain: { kind: 'numeric', minimum: 200, maximum: 900 } },
}))

watchEffect(() => {
  label.value = `${chart.value.data.at(-1)!.id} 측정 추가, 최근 ${chart.value.data.length}대 표시`
})
</script>

<template>
  <UIScatterChart v-bind="chart" label="장비별 소비 전력과 처리량" :animate="{ update: true }" />
</template>
