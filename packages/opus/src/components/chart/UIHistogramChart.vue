<script setup lang="ts">
import { ChartBar, ChartCartesian, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { computed } from 'vue'
import type { ChartAxisOptions } from './cartesian-series'
import { chartNumber, useChartRowLabel, type ChartID, type ChartTooltipSlots, type DataChartProps } from './chart-data'
import { useChartFormats } from './chart-format'
import type { ChartPainters, ChartTickFormatter } from './chart-painter'
import { paintBars } from './painters/bars'
import { plotGuides } from './painters/plot-guides'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { rectangle: paintBars }, guides: [plotGuides] }
const props = withDefaults(defineProps<DataChartProps<'bar'> & {
  data: readonly number[]
  binWidth?: number
  xAxis?: ChartAxisOptions
  yAxis?: ChartAxisOptions
}>(), { tooltip: false })
defineSlots<ChartTooltipSlots>()

const limit = 512
const formats = useChartFormats()
const rowLabel = useChartRowLabel()
const rows = computed(() => {
  let min = Infinity
  let max = -Infinity
  const values = props.data.filter(chartNumber)
  for (const value of values) {
    min = Math.min(min, value)
    max = Math.max(max, value)
  }
  if (!values.length) return []
  const binCount = Math.max(1, Math.ceil(Math.sqrt(values.length)))
  const automaticWidth = max / binCount - min / binCount
  const width = Math.max(
    chartNumber(props.binWidth) && props.binWidth > 0 ? props.binWidth : automaticWidth || 1,
    max / (limit - 2) - min / (limit - 2),
    Math.max(Math.abs(min), Math.abs(max)) * Number.EPSILON,
  )
  function bin(value: number) {
    const quotient = value / width
    const boundary = Math.round(quotient)
    return Math.abs(quotient - boundary) <= Math.abs(quotient) * Number.EPSILON ? boundary : Math.floor(quotient)
  }
  const first = bin(min)
  const format = formats.value.number('exact')
  const buckets = Array.from({ length: bin(max) - first + 1 }, (_, index) => {
    // A bound may be any number, which a stable ID may not, so a bin goes by its place among the multiples of the width.
    const id = first + index
    const lower = id * width
    return { id, lower, range: `${format.format(lower)}–${format.format(lower + width)}`, count: 0 }
  })
  for (const value of values) buckets[bin(value) - first]!.count++
  return buckets
})
const labels = computed(() => new Map(rows.value.map(row => [row.id, rowLabel(row.range, row.count)])))
const ranges = computed(() => new Map(rows.value.map(row => [row.lower, row.range])))
const datumLabel = (id: ChartID) => typeof id === 'number' ? labels.value.get(id) ?? String(id) : id
const formatTick: ChartTickFormatter = (value, axis) => axis.id === 'bins' && typeof value === 'number' ? ranges.value.get(value) : undefined
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="datumLabel" :styles :animate :tooltip :format-tick="formatTick" kind="distribution" adjoining-bars>
    <ChartCartesian>
      <ChartXAxis v-bind="xAxis" id="bins" field="lower" scale="categorical" />
      <ChartYAxis v-bind="yAxis" id="frequency" field="count" scale="linear" />
      <ChartBar id="bins" :data="rows" x-axis="bins" y-axis="frequency" v-bind="yAxis?.label === undefined ? {} : { label: yAxis.label }" />
    </ChartCartesian>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
