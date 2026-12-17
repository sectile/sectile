<script lang="ts">
const windowSize = 40

const seconds = 1000

const baseTime = Date.UTC(2026, 10, 21, 3)

// The request count of one second once every late request has arrived.
function finalCount(id: number) {
  return Math.round(58 + 22 * Math.sin(id / 29) + 12 * Math.sin(id / 3) + 8 * Math.sin(id))
}

// An even step adds a new second with a preliminary count; the next odd step corrects it to its final count.
export function requestSamples(step: number) {
  const latestId = windowSize - 1 + Math.floor(step / 2)
  const corrected = step % 2 === 1
  // Keep one extra observation so the line can cross the moving left edge.
  const first = Math.max(0, latestId - windowSize)
  return Array.from({ length: latestId - first + 1 }, (_, offset) => {
    const id = first + offset
    const count = finalCount(id)
    return { id, time: baseTime + id * seconds, count: id === latestId && !corrected ? count - 8 : count }
  })
}
</script>

<script setup lang="ts">
import { computed } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()

const samples = computed(() => requestSamples(step))

const latest = computed(() => samples.value.at(-1)!)

const timeDomain = computed(() => ({
  kind: 'temporal' as const,
  minimum: latest.value.time - (windowSize - 1) * seconds,
  maximum: latest.value.time,
}))

const countDomain = computed(() => {
  const counts = samples.value.slice(-windowSize).map(sample => sample.count)
  return {
    kind: 'numeric' as const,
    minimum: Math.floor((Math.min(...counts) - 4) / 10) * 10,
    maximum: Math.ceil((Math.max(...counts) + 4) / 10) * 10,
  }
})
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="{ accessibilityLabel: '실시간 요청 수 시뮬레이션' }">
    <UIChartLegend :items="[{ label: '초당 요청 수', value: `최근 ${windowSize}초` }]" />
    <UIChartCartesian>
      <UIChartXAxis id="time" scale="temporal" field="time" :ticks="6" :domain="timeDomain" />
      <UIChartYAxis id="count" scale="linear" field="count" :domain="countDomain" :ticks="5" label="요청 수 (건)" />
      <UIChartLine id="requests" label="초당 요청 수" :data="samples" x-axis="time" y-axis="count" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
