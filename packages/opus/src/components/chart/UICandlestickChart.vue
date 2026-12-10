<script setup lang="ts">
import { computed } from 'vue'
import { ChartCandlestick, ChartCartesian, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { useLabelLanguage } from '../shared/control-labels'
import type { ChartAxisOptions } from './cartesian-series'
import { chartNumber, chartRowLabel, chartTime, type ChartID, type ChartTooltipSlots, type DataChartProps } from './chart-data'
import UIChartLegend from './UIChartLegend.vue'
import UIDataChartFrame from './UIDataChartFrame.vue'

type Candle = Readonly<{ date: Date | number; open: number; high: number; low: number; close: number }>
const props = withDefaults(defineProps<DataChartProps<'candle'> & {
  data: readonly Candle[]
  xAxis?: ChartAxisOptions
  yAxis?: ChartAxisOptions
  legend?: boolean
}>(), { tooltip: true, legend: true })
defineSlots<ChartTooltipSlots>()

const fields = ['open', 'high', 'low', 'close'] as const
const priceNames = {
  ko: { open: '시가', high: '고가', low: '저가', close: '종가', rise: '상승', fall: '하락', price: '가격' },
  en: { open: 'Open', high: 'High', low: 'Low', close: 'Close', rise: 'Up', fall: 'Down', price: 'Price' },
}
const language = useLabelLanguage()
const priceLabels = computed(() => priceNames[language.value])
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
const rows = computed(() => [...candles.value.values()].sort((a, b) => a.date - b.date))
const timeDomain = computed(() => {
  const first = rows.value.at(0)
  const last = rows.value.at(-1)
  if (!first || !last) return
  const next = rows.value[1]
  const previous = rows.value.at(-2)
  const left = next ? (next.date - first.date) / 2 : 43_200_000
  const right = previous ? (last.date - previous.date) / 2 : 43_200_000
  return { kind: 'temporal' as const, minimum: first.date - left, maximum: last.date + right }
})
const legendItems = computed(() => [
  { label: priceLabels.value.rise, color: props.styles?.candle?.fill ?? 'var(--ui-chart-rise)' },
  { label: priceLabels.value.fall, color: props.styles?.candle?.fill ?? 'var(--ui-chart-fall)' },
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
const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 })
const dateFormat = computed(() => new Intl.DateTimeFormat(language.value, { dateStyle: 'medium', timeZone: 'UTC' }))
const candleID = (row: { readonly date: number }): ChartID => row.date
function candleLabel(id: ChartID) {
  const date = Number(id)
  const candle = candles.value.get(date)
  return candle ? chartRowLabel(dateFormat.value.format(date), ...fields.map(field => `${priceLabels.value[field]} ${format.format(candle[field])}`)) : String(id)
}
</script>

<template>
  <UIDataChartFrame :label :datum-label="candleLabel" :styles :animate :tooltip="tooltip ? 'shared' : false">
    <UIChartLegend v-if="legend" :items="legendItems" />
    <ChartCartesian>
      <ChartXAxis v-bind="timeDomain === undefined ? xAxis : { domain: timeDomain, ...xAxis }" id="date" field="date" scale="temporal" />
      <ChartYAxis v-bind="yAxis" id="price" scale="linear" />
      <ChartCandlestick id="candles" :data="rows" :label="priceLabels.price" :body x-axis="date" y-axis="price" :get-id="candleID" />
    </ChartCartesian>
    <template #tooltip="datum">
      <slot v-if="$slots['tooltip']" name="tooltip" v-bind="datum" />
      <template v-else-if="typeof datum.x === 'number' && candles.has(datum.x)">
        <strong>{{ dateFormat.format(datum.x) }}</strong>
        <div v-for="field in fields" :key="field" class="ui-chart-tooltip__value">
          <span>{{ priceLabels[field] }}</span><strong>{{ format.format(candles.get(datum.x)![field]) }}</strong>
        </div>
      </template>
    </template>
  </UIDataChartFrame>
</template>
