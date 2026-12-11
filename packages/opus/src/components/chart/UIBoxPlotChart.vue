<script setup lang="ts" generic="Datum extends object">
import { tryResolveChartBoxSummary, type ChartBoxSummary } from '@sectile/chart/contract'
import { ChartBoxPlot, ChartCartesian, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { useMessages } from '../shared/opus.messages'
import type { ChartAxisOptions, ChartCategoryField, FieldOf } from './cartesian-series'
import { chartCategory, chartFieldValue, chartRowLabel, useChartRows, type ChartRowsProps, type ChartTooltipSlots } from './chart-data'
import { chartMessages } from './chart.messages'
import UIDataChartFrame from './UIDataChartFrame.vue'

const props = withDefaults(defineProps<ChartRowsProps<Datum, 'box' | 'line' | 'point'> & {
  category?: ChartCategoryField<NoInfer<Datum>>
  summary?: FieldOf<NoInfer<Datum>, ChartBoxSummary>
  categoryAxis?: ChartAxisOptions
  valueAxis?: ChartAxisOptions
}>(), { tooltip: false })
defineSlots<ChartTooltipSlots>()
const messages = useMessages('chart', chartMessages)

const { rows, datumLabel } = useChartRows(props, row => {
  const category = chartFieldValue(row, props.category ?? 'category')
  const summary = tryResolveChartBoxSummary({ summary: chartFieldValue(row, props.summary ?? 'summary') })
  if (chartCategory(category) && summary.ok) return { category, summary: summary.value }
  return undefined
}, ({ category, summary }) => chartRowLabel(category, ...summary))

// Rows run from the upper whisker down, in the order the box is drawn.
const summaryRows = [4, 3, 2, 1, 0] as const
const format = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 6 })
function summaryValue(value: number) {
  const unit = props.valueAxis?.unit
  return unit ? `${format.format(value)} ${unit}` : format.format(value)
}
</script>

<template>
  <UIDataChartFrame :label :datum-label="datumLabel" :styles :animate :tooltip kind="distribution">
    <ChartCartesian>
      <ChartXAxis v-bind="categoryAxis" id="category" scale="categorical" field="category" />
      <ChartYAxis v-bind="valueAxis" id="value" scale="linear" />
      <ChartBoxPlot id="distribution" :data="rows" x-axis="category" y-axis="value" v-bind="valueAxis?.label === undefined ? {} : { label: valueAxis.label }" />
    </ChartCartesian>
    <template #tooltip="datum">
      <slot v-if="$slots['tooltip']" name="tooltip" v-bind="datum" />
      <template v-else-if="datum.info?.summary">
        <strong class="opus-chart-tooltip__title">{{ datum.title }}</strong>
        <div v-for="index in summaryRows" :key="index" class="opus-chart-tooltip__value">
          <span>{{ messages.boxSummary[index] }}</span><strong>{{ summaryValue(datum.info.summary[index]) }}</strong>
        </div>
      </template>
    </template>
  </UIDataChartFrame>
</template>
