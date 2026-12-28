<script lang="ts">
export const axes = [{ id: 'load', label: 'X축', orientation: 'x' }, { id: 'latency', label: 'Y축', orientation: 'y' }] as const

export const initialRanges = {
  load: { minimum: 20, maximum: 100 },
  latency: { minimum: 30, maximum: 150 },
}
</script>

<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { useId } from 'vue'

const { controls = 'auto' } = defineProps<{ controls?: 'auto' | 'always' }>()

const ranges = defineModel<typeof initialRanges>('ranges', { default: () => initialRanges })

const instructionsId = useId()

const axisIds = axes.map(({ id }) => id)

const controlLabels = { backward: '이전 범위', forward: '다음 범위', zoomIn: '확대', zoomOut: '축소', reset: '초기화' }

const loadDomain = { kind: 'numeric', minimum: 0, maximum: 120 } as const

const latencyDomain = { kind: 'numeric', minimum: 0, maximum: 180 } as const

const initialLoad = { kind: 'continuous', ...initialRanges.load } as const

const initialLatency = { kind: 'continuous', ...initialRanges.latency } as const

const samples = Array.from({ length: 64 }, (_, id) => {
  const load = 10 + (id * 13) % 110
  const jitter = Math.sin(id * 184.3) * 22 + Math.cos(id * 91.1) * 9
  return { id, load, latency: Math.round(49 + load * 0.7 + jitter) }
})

const chartHandlers = defineComponentHandlers('Chart', {
  'update:view'(view) {
    const next = { ...ranges.value }
    for (const { axisID, visible } of view?.axes ?? []) {
      if (visible.kind !== 'continuous') continue
      if (axisID === 'load' || axisID === 'latency') next[axisID] = visible
    }
    ranges.value = next
  },
})
</script>

<template>
  <UIChart
    :animate="{ update: true }"
    :dom="{ accessibilityLabel: '동시 요청 수와 응답 시간 탐색' }"
    :aria-describedby="instructionsId"
    v-bind="chartHandlers"
  >
    <UIChartCartesian>
      <UIChartXAxis id="load" scale="linear" field="load" label="동시 요청 (건)" :domain="loadDomain" :ticks="5">
        <UIChartAxisView :minimum-span="10" :initial="initialLoad" />
      </UIChartXAxis>
      <UIChartYAxis id="latency" scale="linear" field="latency" label="응답 시간 (ms)" :domain="latencyDomain" :ticks="5">
        <UIChartAxisView :minimum-span="15" :initial="initialLatency" />
      </UIChartYAxis>
      <UIChartScatter id="requests" :data="samples" x-axis="load" y-axis="latency" label="응답 시간" />
      <UIChartNavigation :axes="axisIds" drag="pan" wheel="zoom" wheel-modifier="control" pinch keyboard />
    </UIChartCartesian>
    <UIChartPlot :controls>
      <UIChartRenderer />
      <template #controls>
        <UIChartViewToolbar :axes="axes" label="축 조작" :labels="controlLabels" />
      </template>
    </UIChartPlot>
    <p :id="instructionsId" class="zoom-hint">
      드래그로 이동하고 <UIKbd>Ctrl</UIKbd>을 누른 채 휠을 굴리거나 두 손가락을 오므리고 벌려 확대하거나 축소합니다.
      각 축 가까이에 있는 버튼으로 한 축씩 조절할 수 있습니다.
    </p>
  </UIChart>
</template>

<style scoped>
.zoom-hint {
  margin: 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body);
}
</style>
