<script setup lang="ts" generic="Datum extends object">
import type { ChartWaterfallRole } from '@sectile/chart/contract'
import { ChartCartesian, ChartWaterfall, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { computed } from 'vue'
import { useMessages } from '../shared/opus.messages'
import type { ChartAxisOptions, ChartCategoryField, ChartValueField, FieldOf } from './cartesian-series'
import { chartMessages } from './chart.messages'
import { chartCategory, chartFieldValue, chartNumber, useChartRowLabel, useChartRows, type ChartID, type ChartRowsProps, type ChartTooltipSlots } from './chart-data'
import type { ChartGrid, ChartPainters } from './chart-painter'
import { plotGuides } from './painters/plot-guides'
import { paintWaterfalls } from './painters/waterfalls'
import UIChartLegend from './UIChartLegend.vue'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { rectangle: paintWaterfalls }, guides: [plotGuides] }
type WaterfallDeltaField<Row> = Row extends unknown ? ChartValueField<Row> : never

const props = withDefaults(defineProps<ChartRowsProps<Datum, 'bar' | 'line'> & {
  category?: ChartCategoryField<NoInfer<Datum>>
  delta?: WaterfallDeltaField<NoInfer<Datum>>
  role?: FieldOf<NoInfer<Datum>, ChartWaterfallRole | undefined>
  openingValue?: number
  categoryAxis?: ChartAxisOptions
  valueAxis?: ChartAxisOptions
  legend?: boolean
  grid?: ChartGrid
}>(), { openingValue: 0, tooltip: false, legend: true })
defineSlots<ChartTooltipSlots>()

const messages = useMessages('chart', chartMessages)
const rowLabel = useChartRowLabel()
const legendItems = computed(() => {
  const labels = [messages.value.increase, messages.value.decrease, messages.value.total]
  const colors = ['--opus-chart-rise', '--opus-chart-fall', '--opus-chart-total']
  return labels.map((label, index) => ({ label, color: `var(${colors[index]})` }))
})
const { rows, datumLabel } = useChartRows(props, (row): { category: ChartID; role: ChartWaterfallRole; delta: number } | undefined => {
  const category = chartFieldValue(row, props.category ?? 'category')
  if (!chartCategory(category)) return
  const role = chartFieldValue(row, props.role ?? 'role')
  const change = chartFieldValue(row, props.delta ?? 'delta')
  if (role === 'subtotal' || role === 'total') return { category, role, delta: 0 }
  if (chartNumber(change)) return { category, role: 'change' as const, delta: change }
  return undefined
}, ({ category, role, delta }) => role === 'change' ? rowLabel(category, delta) : String(category))
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="datumLabel" :styles :animate :tooltip :grid kind="waterfall">
    <UIChartLegend v-if="legend && rows.length" :items="legendItems" />
    <ChartCartesian>
      <ChartXAxis v-bind="categoryAxis" id="category" scale="categorical" />
      <ChartYAxis :ticks="5" v-bind="valueAxis" id="balance" scale="linear" />
      <ChartWaterfall id="changes" :data="rows" x-axis="category" y-axis="balance" :opening-value="chartNumber(openingValue) ? openingValue : 0"
        :get-category="row => row.category" :get-delta="row => row.delta" :get-role="row => row.role" v-bind="valueAxis?.label === undefined ? {} : { label: valueAxis.label }" />
    </ChartCartesian>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
