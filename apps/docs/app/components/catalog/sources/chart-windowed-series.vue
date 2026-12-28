<script lang="ts">
export const minutesPerDay = 24 * 60

export const initialWindow = { minimum: Date.UTC(2026, 6, 1), maximum: Date.UTC(2026, 6, 4) }

export const number = new Intl.NumberFormat('ko-KR')

export const time = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
})
</script>

<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { onMounted, shallowRef, watch } from 'vue'

interface Sample { id: number; time: number; count: number }

const minute = 60_000

const day = minutesPerDay * minute

const dateLimit = 8_640_000_000_000_000

const timeDomain = { kind: 'temporal', minimum: -dateLimit, maximum: dateLimit } as const

const initialView = { kind: 'continuous', ...initialWindow } as const

const countDomain ={ kind: 'numeric', minimum: 20, maximum: 100 } as const

const samples = shallowRef<Sample[]>([])

const navigationAxes = ['time']

const toolbarAxes = [{ id: 'time', label: '시간축' }]

const controlLabels = { backward: '과거로 이동', forward: '미래로 이동', zoomIn: '확대', zoomOut: '축소', reset: '시작 범위로 돌아가기' }

const tickTime = new Intl.DateTimeFormat('ko-KR', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
})

function formatTimeTick(value: string | number, axis: { id: string | number }) {
  if (axis.id === 'time' && typeof value === 'number') return tickTime.format(value)
}

const visibleWindow = defineModel<typeof initialWindow>('visibleWindow', { default: () => initialWindow })

const sampleCount = defineModel<number>('sampleCount', { default: 0 })

const drawnPoints = defineModel<number>('drawnPoints', { default: 0 })

let chunks = new Map<number, Sample[]>()

function requestCount(id: number) {
  const index = id - initialWindow.minimum / minute
  return Math.round(60 + 13 * Math.sin(index / 225) + 7 * Math.cos(index / 37) + (index % 397 === 0 ? 16 : 0))
}

function loadWindow({ minimum, maximum }: typeof initialWindow) {
  // Retain one day before and after the visible window, within the Date range.
  const first = Math.max(-dateLimit / day, Math.floor(minimum / day) - 1)
  const last = Math.min(dateLimit / day - 1, Math.floor(maximum / day) + 1)
  if (chunks.size === last - first + 1 && chunks.has(first) && chunks.has(last)) return

  const nextChunks = new Map<number, Sample[]>()
  const data: Sample[] = []
  for (let index = first; index <= last; index++) {
    const chunk = chunks.get(index) ?? Array.from({ length: minutesPerDay }, (_, offset) => {
      // A timestamp always produces the same demo value, even after eviction.
      const id = index * minutesPerDay + offset
      return { id, time: id * minute, count: requestCount(id) }
    })
    nextChunks.set(index, chunk)
    data.push(...chunk)
  }
  chunks = nextChunks
  samples.value = data
  sampleCount.value = data.length
}

const sampleId = (sample: Sample) => String(sample.id)

const chartHandlers = defineComponentHandlers('Chart', {
  'update:view'(view) {
    const range = view?.axes.find(axis => axis.axisID === 'time')?.visible
    if (range?.kind !== 'continuous') return
    const { minimum, maximum } = visibleWindow.value
    if (range.minimum !== minimum || range.maximum !== maximum) {
      visibleWindow.value = { minimum: range.minimum, maximum: range.maximum }
    }
  },
})

onMounted(() => loadWindow(visibleWindow.value))
watch(visibleWindow, loadWindow, { flush: 'post' })

function sampleLabel(id: string | number) {
  const timestamp = Number(id)
  return Number.isFinite(timestamp) ? `${time.format(timestamp * minute)}에 ${number.format(requestCount(timestamp))}건` : String(id)
}
</script>

<template>
  <UIChart
    :animate="{ update: true }"
    :dom="{
      accessibilityLabel: '시간 범위에 따라 불러오는 분당 요청 수',
      accessibilityLimit: 48,
      renderPolicy: { type: 'fixed', maximumRepresentatives: 16_384 },
      getAccessibleDatumLabel: sampleLabel,
      onProjectionChange: ({ diagnostics }) => drawnPoints = diagnostics.emittedPrimitives,
    }"
    :format-tick="formatTimeTick"
    v-bind="chartHandlers"
  >
    <UIChartLegend :items="[{ label: '분당 요청 수' }]" />
    <UIChartCartesian>
      <UIChartXAxis id="time" scale="temporal" field="time" :domain="timeDomain" :ticks="6" label="관측 시각 (UTC)">
        <UIChartAxisView :initial="initialView" :minimum-span="60 * minute" :maximum-span="7 * day" />
      </UIChartXAxis>
      <UIChartYAxis id="count" scale="linear" field="count" :domain="countDomain" :ticks="5" label="분당 요청 수 (건)" />
      <UIChartLine id="requests" :data="samples" x-axis="time" y-axis="count" label="분당 요청 수 (건)" :getID="sampleId" />
      <UIChartNavigation :axes="navigationAxes" drag="pan" wheel="zoom" wheel-modifier="control" pinch keyboard />
    </UIChartCartesian>
    <UIChartPlot>
      <UIChartRenderer />
      <template #controls>
        <UIChartViewToolbar :axes="toolbarAxes" label="시간축 조작" :labels="controlLabels" />
      </template>
    </UIChartPlot>
  </UIChart>
</template>
