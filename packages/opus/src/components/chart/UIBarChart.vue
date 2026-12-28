<script setup lang="ts" generic="Datum extends object">
import { ChartCartesian, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { computed } from 'vue'
import { UIChartBar } from './chart-bar'
import type { ChartTooltipDatum } from './chart-tooltip'
import { useCartesianSeries, type CartesianSeriesChartProps, type ChartAxisOptions, type ChartCategoryField } from './cartesian-series'
import type { ChartPainters } from './chart-painter'
import { paintBars } from './painters/bars'
import { plotGuides } from './painters/plot-guides'
import UIChartLegend from './UIChartLegend.vue'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { rectangle: paintBars }, guides: [plotGuides] }
const props = withDefaults(defineProps<CartesianSeriesChartProps<Datum, 'bar'> & {
  category: ChartCategoryField<NoInfer<Datum>>
  categoryAxis?: ChartAxisOptions
  valueAxis?: ChartAxisOptions
  orientation?: 'vertical' | 'horizontal'
  placement?: 'grouped' | 'stacked'
}>(), { legend: true, orientation: 'vertical', placement: 'grouped', tooltip: false })
defineSlots<{ tooltip?(datum: ChartTooltipDatum): unknown }>()

const { rows, layers, dom, legend: legendItems, styles: plotStyles } = useCartesianSeries(props, () => props.category, () => 'bar')
const horizontal = computed(() => props.orientation === 'horizontal')
const categories = computed(() => {
  const values = new Set(rows.value.flatMap(({ axis }) => typeof axis === 'number' || typeof axis === 'string' ? [axis] : []))
  const ordered = [...values]
  return {
    ...props.categoryAxis,
    id: 'category',
    scale: 'categorical',
    domain: props.categoryAxis?.domain ?? { kind: 'categorical', values: horizontal.value ? ordered.reverse() : ordered },
  } as const
})
const values = computed(() => ({ ...props.valueAxis, id: 'value', scale: 'linear' } as const))
const x = computed(() => horizontal.value ? values.value : categories.value)
const y = computed(() => horizontal.value ? categories.value : values.value)
const stack = { stack: 'values' }
const bars = computed(() => layers.value.map(layer => ({
  ...layer,
  data: layer.data.flatMap(({ value, ...point }) => value === null ? [] : [{ ...point, value }]),
})))
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="dom.getAccessibleDatumLabel" :styles="plotStyles" :animate :grid :format-tick="formatTick"
    :tooltip :tooltip-group="tooltipGroup">
    <UIChartLegend v-if="legend" :items="legendItems" />
    <ChartCartesian>
      <ChartXAxis v-bind="x" />
      <ChartYAxis v-bind="y" />
      <UIChartBar v-for="layer in bars" :key="layer.id" v-bind="layer" :x-axis="x.id" :y-axis="y.id"
        :get-x="point => horizontal ? point.value : point.axis" :get-y="point => horizontal ? point.axis : point.value"
        :orientation :placement="placement === 'stacked' ? stack : 'grouped'" />
    </ChartCartesian>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
