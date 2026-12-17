<script setup lang="ts">
import { useTemporalFormatter } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
// Show times in the zone the chart axis uses: the app's temporal provider, or UTC without one.
const temporal = useTemporalFormatter()
const clock = computed(() => new Intl.DateTimeFormat('ko-KR', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: temporal.value?.timeZone ?? 'UTC',
}))

// Late logs and deduplication revise the counts of the same five times; the same revision always gives the same values.
function requests(index: number) {
  return Math.round(55 + 20 * Math.sin(step * 0.9 + index * 1.4) + 9 * Math.sin(step * 2.3 + index * 0.7))
}

const series = computed(() => ({
  label: '요청 건수',
  data: Array.from({ length: 5 }, (_, id) => ({ id, time: start + id * interval, requests: requests(id) })),
  x: { field: 'time', scale: 'temporal', ticks: 5 },
  y: { field: 'requests', domain: { kind: 'numeric', minimum: 0, maximum: 100 }, label: '요청', unit: '건' },
} as const))

watchEffect(() => {
  const peak = series.value.data.reduce((top, item) => item.requests > top.requests ? item : top)
  label.value = `${step + 1}차 정정, 요청이 가장 많은 시각 ${clock.value.format(peak.time)}(${peak.requests}건)`
})
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '시각별 요청 건수 정정' }" :series :animate="{ update: true }" />
</template>
