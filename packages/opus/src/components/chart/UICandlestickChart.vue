<script setup lang="ts">
import { computed } from 'vue'
import { ChartCandlestick, ChartCartesian, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { useMessages } from '../shared/opus.messages'
import type { ChartAxisOptions } from './cartesian-series'
import { chartMessages } from './chart.messages'
import { chartDay, chartDayData, useChartFormats } from './chart-format'
import { chartNumber, chartTime, useChartRowLabel, type ChartID, type ChartTooltipSlots, type DataChartProps } from './chart-data'
import type { ChartPainters } from './chart-painter'
import { paintCandles } from './painters/candles'
import { plotGuides } from './painters/plot-guides'
import UIChartLegend from './UIChartLegend.vue'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { candle: paintCandles }, guides: [plotGuides] }
type Candle = Readonly<{ date: Date | number; open: number; high: number; low: number; close: number }>
const props = withDefaults(defineProps<DataChartProps<'candle'> & {
  data: readonly Candle[]
  xAxis?: ChartAxisOptions
  yAxis?: ChartAxisOptions
  /** Whether candles stand one step apart, without room for days that have none, or as far apart as their dates. */
  spacing?: 'even' | 'time'
  legend?: boolean
}>(), { tooltip: false, spacing: 'even', legend: true })
defineSlots<ChartTooltipSlots>()

const fields = ['open', 'high', 'low', 'close'] as const
const messages = useMessages('chart', chartMessages)
const formats = useChartFormats()
const rowLabel = useChartRowLabel()
const candles = computed(() => {
  const byDate = new Map<number, Omit<Candle, 'date'> & { date: number }>()
  for (const candle of props.data) {
    const date = chartTime(candle.date)
    // The chart owner draws a candle only when its open and close lie between its low and high.
    if (date !== undefined && fields.every(field => chartNumber(candle[field]))
      && candle.low <= Math.min(candle.open, candle.close) && candle.high >= Math.max(candle.open, candle.close)) {
      byDate.set(date, { ...candle, date })
    }
  }
  return byDate
})
/** The dates a time axis is asked to show. */
const range = computed(() => typeof props.xAxis?.domain === 'object' && props.xAxis.domain.kind === 'temporal' ? props.xAxis.domain : undefined)
const rows = computed(() => {
  const sorted = [...candles.value.values()].sort((a, b) => a.date - b.date)
  if (props.spacing === 'time' || !range.value) return sorted
  const { minimum, maximum } = range.value
  return sorted.filter(({ date }) => date >= Number(minimum) && date <= Number(maximum))
})
const dateAxis = computed(() => {
  if (props.spacing !== 'time') {
    return { ...props.xAxis, scale: 'categorical' as const, categories: 'temporal' as const, ...(range.value ? { domain: 'auto' as const } : {}) }
  }
  const first = rows.value.at(0)
  const last = rows.value.at(-1)
  if (!first || !last) return { ...props.xAxis, scale: 'temporal' as const }
  // The outermost candles get the room that every candle has, so the domain moves as steadily as the dates do.
  let distance = rows.value.length > 1 ? Number.POSITIVE_INFINITY : chartDay
  for (const [index, { date }] of rows.value.entries()) if (index > 0) distance = Math.min(distance, date - rows.value[index - 1]!.date)
  return {
    domain: { kind: 'temporal' as const, minimum: first.date - distance / 2, maximum: last.date + distance / 2 },
    ...props.xAxis, scale: 'temporal' as const,
  }
})
const legendItems = computed(() => [
  { label: messages.value.rise, color: props.styles?.candle?.fill ?? 'var(--opus-chart-rise)' },
  { label: messages.value.fall, color: props.styles?.candle?.fill ?? 'var(--opus-chart-fall)' },
])
// The owner sizes candle bodies, so the candle style's width options become the layer's body.
const body = computed(() => {
  const candle = props.styles?.candle
  const ratio = candle?.widthRatio
  const maximum = candle?.maxWidth
  if (ratio === 0) return { maximum: 0 }
  return {
    ...(ratio !== undefined && Number.isFinite(ratio) && ratio > 0 ? { ratio: Math.min(ratio, 1) } : {}),
    ...(maximum !== undefined && Number.isFinite(maximum) && maximum >= 0 ? { maximum } : {}),
  }
})
const format = computed(() => formats.value.number('decimal'))
const dateFormat = computed(() => formats.value.date(chartDayData(candles.value.keys(), formats.value) ? 'medium' : 'mediumTime'))
const candleID = (row: { readonly date: number }): ChartID => row.date
function candleLabel(id: ChartID) {
  const date = Number(id)
  const candle = candles.value.get(date)
  return candle ? rowLabel(dateFormat.value.format(date), ...fields.map(field => `${messages.value[field]} ${format.value.format(candle[field])}`)) : String(id)
}
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="candleLabel" :styles :animate :tooltip="tooltip ? 'shared' : false">
    <UIChartLegend v-if="legend" :items="legendItems" />
    <ChartCartesian>
      <ChartXAxis v-bind="dateAxis" id="date" field="date" />
      <ChartYAxis v-bind="yAxis" id="price" scale="linear" />
      <ChartCandlestick id="candles" :data="rows" :label="messages.price" :body x-axis="date" y-axis="price" :get-id="candleID" />
    </ChartCartesian>
    <template #tooltip="datum">
      <slot v-if="$slots['tooltip']" name="tooltip" v-bind="datum" />
      <template v-else-if="typeof datum.x === 'number' && candles.has(datum.x)">
        <strong>{{ dateFormat.format(datum.x) }}</strong>
        <div v-for="field in fields" :key="field" class="opus-chart-tooltip__value">
          <span>{{ messages[field] }}</span><strong>{{ format.format(candles.get(datum.x)![field]) }}</strong>
        </div>
      </template>
    </template>
  </UIDataChartFrame>
</template>
