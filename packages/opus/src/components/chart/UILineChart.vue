<script setup lang="ts" generic="Datum extends object">
import { ChartCartesian, ChartLine, ChartXAxis, ChartYAxis, type ChartAxisProps } from '@sectile/vue/chart'
import type { ChartTooltipDatum } from './chart-tooltip'
import { useCartesianSeries, type CartesianSeriesChartProps, type ChartAxisOptions, type ChartField } from './cartesian-series'
import type { ChartPainters } from './chart-painter'
import { paintLines } from './painters/lines'
import { plotGuides } from './painters/plot-guides'
import { paintPoints } from './painters/points'
import UIChartLegend from './UIChartLegend.vue'
import UIDataChartFrame from './UIDataChartFrame.vue'

// A value between two gaps has no line to be on, so it is a point.
const painters: ChartPainters = { marks: { polyline: paintLines, point: paintPoints }, guides: [plotGuides] }
const props = withDefaults(defineProps<CartesianSeriesChartProps<Datum, 'line' | 'point' | 'area'> & {
  x: ChartAxisOptions & { field: ChartField<NoInfer<Datum>>; scale?: NonNullable<ChartAxisProps['scale']> }
  y?: ChartAxisOptions & { scale?: 'linear' | 'logarithmic' }
  interpolation?: 'linear' | 'step-after'
}>(), { legend: true, tooltip: false })
defineSlots<{ tooltip?(datum: ChartTooltipDatum): unknown }>()

const { layers, dom, legend: legendItems, styles: plotStyles } = useCartesianSeries(props, () => props.x.field, () => 'line')
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="dom.getAccessibleDatumLabel" :styles="plotStyles" :animate :grid :format-tick="formatTick"
    :tooltip :tooltip-group="tooltipGroup">
    <UIChartLegend v-if="legend" :items="legendItems" />
    <ChartCartesian>
      <ChartXAxis scale="linear" v-bind="x" id="x" />
      <ChartYAxis scale="linear" v-bind="y" id="y" />
      <ChartLine v-for="layer in layers" :key="layer.id" v-bind="interpolation === undefined ? layer : { ...layer, interpolation }" x-axis="x" y-axis="y"
        :get-x="point => point.axis" :get-y="point => point.value" missing="break" />
    </ChartCartesian>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
