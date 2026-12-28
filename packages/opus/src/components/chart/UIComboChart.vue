<script setup lang="ts" generic="Datum extends object">
import type { ChartAxisInputValue } from '@sectile/chart/contract'
import { ChartCartesian, ChartLine, ChartScatter, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { computed } from 'vue'
import { UIChartBar } from './chart-bar'
import { useCartesianSeries, type CartesianSeriesChartProps, type ChartFieldSeries } from './cartesian-series'
import type { ChartAxisSettings, ChartFieldAxis, ChartTooltipSlots } from './chart-data'
import type { ChartPainters } from './chart-painter'
import { paintBars } from './painters/bars'
import { paintLines } from './painters/lines'
import { plotGuides } from './painters/plot-guides'
import { paintPoints } from './painters/points'
import UIChartLegend from './UIChartLegend.vue'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { rectangle: paintBars, polyline: paintLines, point: paintPoints }, guides: [plotGuides] }
const props = withDefaults(defineProps<Omit<CartesianSeriesChartProps<Datum, 'bar' | 'line' | 'point' | 'area'>, 'series'> & {
  x?: ChartFieldAxis<NoInfer<Datum>, ChartAxisInputValue>
  y?: ChartAxisSettings
  secondaryY?: ChartAxisSettings
  series: readonly (ChartFieldSeries<NoInfer<Datum>> & {
    kind: 'line' | 'bar' | 'scatter'
    axis?: 'primary' | 'secondary'
    interpolation?: 'linear' | 'step-after'
  })[]
}>(), { legend: true, tooltip: false })
defineSlots<ChartTooltipSlots>()

const { layers, dom, legend: legendItems, styles: plotStyles } = useCartesianSeries<Datum>(props, () => props.x?.field, index => {
  const { kind } = props.series[index]!
  return kind === 'scatter' ? 'point' : kind
})
const plotted = computed(() => layers.value.map((layer, index) => {
  const { kind, axis = 'primary', interpolation } = props.series[index]!
  return { ...layer, kind, axis, interpolation, points: layer.data.flatMap(({ value, ...row }) => value === null ? [] : [{ ...row, value }]) }
}))
const needsSecondary = computed(() => props.series.some(series => series.axis === 'secondary'))
const xScale = computed(() => props.series.some(series => series.kind === 'bar') ? 'categorical' : 'linear')
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="dom.getAccessibleDatumLabel" :styles="plotStyles" :animate :grid :format-tick="formatTick"
    :tooltip :tooltip-group="tooltipGroup">
    <UIChartLegend v-if="legend" :items="legendItems" />
    <ChartCartesian>
      <ChartXAxis :scale="xScale" v-bind="x" id="x" field="axis" />
      <ChartYAxis scale="linear" v-bind="y" id="primary" field="value" />
      <ChartYAxis v-if="needsSecondary" scale="linear" v-bind="secondaryY" side="right" id="secondary" field="value" />
      <template v-for="layer in plotted" :key="layer.id">
        <ChartLine v-if="layer.kind === 'line'" :id="layer.id" :data="layer.data" x-axis="x" :y-axis="layer.axis" :label="layer.label"
          :get-y="row => row.value" v-bind="layer.interpolation === undefined ? {} : { interpolation: layer.interpolation }" missing="break" />
        <UIChartBar v-else-if="layer.kind === 'bar'" :id="layer.id" :data="layer.points" x-axis="x" :y-axis="layer.axis" :label="layer.label" placement="grouped" />
        <ChartScatter v-else :id="layer.id" :data="layer.points" x-axis="x" :y-axis="layer.axis" :label="layer.label" />
      </template>
    </ChartCartesian>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
