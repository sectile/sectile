<script setup lang="ts" generic="Datum extends object">
import type { ChartAxisInputValue } from '@sectile/chart/contract'
import { ChartBand, ChartCartesian, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { chartAxisValue, type ChartValueField } from './cartesian-series'
import { chartFieldValue, useChartRowLabel, useChartRows, type ChartAxisSettings, type ChartFieldAxis, type ChartRowsProps, type ChartTooltipSlots } from './chart-data'
import type { ChartPainters } from './chart-painter'
import { plotGuides } from './painters/plot-guides'
import { paintPolygons } from './painters/polygons'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { polygon: paintPolygons }, guides: [plotGuides] }
const props = withDefaults(defineProps<ChartRowsProps<Datum, 'area'> & {
  x?: ChartFieldAxis<NoInfer<Datum>, ChartAxisInputValue>
  y?: ChartAxisSettings
  lower?: ChartValueField<NoInfer<Datum>>
  upper?: ChartValueField<NoInfer<Datum>>
}>(), { tooltip: false })
defineSlots<ChartTooltipSlots>()
const rowLabel = useChartRowLabel(() => rows.value.map(({ x }) => x))

const { rows, datumLabel } = useChartRows(props, row => {
  const x = chartFieldValue(row, props.x?.field ?? 'x')
  const lower = chartFieldValue(row, props.lower ?? 'lower')
  const upper = chartFieldValue(row, props.upper ?? 'upper')
  if (!chartAxisValue(x)) return
  // Missing bounds are a gap; reversed or non-finite bounds reach the chart owner, which rejects them.
  if (typeof lower === 'number' && typeof upper === 'number') return { x, lower, upper }
  return { x, lower: null, upper: null }
}, ({ x, lower, upper }) => lower === null || upper === null ? rowLabel(x) : rowLabel(x, lower, upper))
</script>

<template>
  <!-- The tooltip describes the observation nearest the pointer, marked by a guide through its bounds. -->
  <UIDataChartFrame :painters :label :datum-label="datumLabel" :styles :animate :tooltip="tooltip ? 'shared' : false" kind="band">
    <ChartCartesian>
      <ChartXAxis scale="linear" v-bind="x" id="x" field="x" />
      <ChartYAxis scale="linear" v-bind="y" id="y" />
      <ChartBand id="range" :data="rows" x-axis="x" y-axis="y" :get-lower="row => row.lower" :get-upper="row => row.upper" v-bind="y?.label === undefined ? {} : { label: y.label }" />
    </ChartCartesian>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
