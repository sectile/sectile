<script setup lang="ts" generic="Datum extends object">
import { tryResolveChartBoxSummary, type ChartBoxSummary } from '@sectile/chart/contract'
import { ChartBoxPlot, ChartCartesian, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import type { ChartAxisOptions, ChartCategoryField, FieldOf } from './cartesian-series'
import { chartCategory, chartFieldValue, chartRowLabel, useChartRows, type ChartRowsProps, type ChartTooltipSlots } from './chart-data'
import UIDataChartFrame from './UIDataChartFrame.vue'

const props = withDefaults(defineProps<ChartRowsProps<Datum, 'box' | 'line' | 'point'> & {
  category?: ChartCategoryField<NoInfer<Datum>>
  summary?: FieldOf<NoInfer<Datum>, ChartBoxSummary>
  categoryAxis?: ChartAxisOptions
  valueAxis?: ChartAxisOptions
}>(), { tooltip: true })
defineSlots<ChartTooltipSlots>()

const { rows, datumLabel } = useChartRows(props, row => {
  const category = chartFieldValue(row, props.category ?? 'category')
  const summary = tryResolveChartBoxSummary({ summary: chartFieldValue(row, props.summary ?? 'summary') })
  if (chartCategory(category) && summary.ok) return { category, summary: summary.value }
  return undefined
}, ({ category, summary }) => chartRowLabel(category, ...summary))
</script>

<template>
  <UIDataChartFrame :label :datum-label="datumLabel" :styles :animate :tooltip kind="distribution">
    <ChartCartesian>
      <ChartXAxis v-bind="categoryAxis" id="category" scale="categorical" field="category" />
      <ChartYAxis v-bind="valueAxis" id="value" scale="linear" />
      <ChartBoxPlot id="distribution" :data="rows" x-axis="category" y-axis="value" v-bind="valueAxis?.label === undefined ? {} : { label: valueAxis.label }" />
    </ChartCartesian>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
