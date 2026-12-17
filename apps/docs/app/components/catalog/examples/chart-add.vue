<script setup lang="ts">
import { useTemporalFormatter } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const start = Date.UTC(2026, 7, 12, 5)
const interval = 10 * 60_000
const visible = 12
// Show times in the zone the chart axis uses: the app's temporal provider, or UTC without one.
const temporal = useTemporalFormatter()
const clock = computed(() => new Intl.DateTimeFormat('ko-KR', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: temporal.value?.timeZone ?? 'UTC',
}))

// Request counts closed every 10 minutes; the same time always gives the same value.
function requests(index: number) {
  return Math.round(52 + 18 * Math.sin(index / 3) + 11 * Math.sin(index * 1.7))
}

const last = computed(() => 5 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
const series = computed(() => ({
  label: '요청 건수',
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => {
    const index = first.value + offset
    return { id: index, time: start + index * interval, requests: requests(index) }
  }),
  // Show the latest 12 intervals; the range shifts when a new count joins on the right.
  x: { field: 'time', scale: 'temporal', domain: {
    kind: 'temporal', minimum: start + first.value * interval, maximum: start + (first.value + visible - 1) * interval,
  } },
  y: { field: 'requests', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 100 } },
} as const))

watchEffect(() => {
  label.value = `${clock.value.format(start + last.value * interval)} 집계 추가, 최근 ${last.value - first.value + 1}개 구간 표시`
})
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '10분마다 추가되는 요청 건수' }" :series :animate="{ update: true }" />
</template>
