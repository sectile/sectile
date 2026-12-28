<script setup lang="ts" generic="Datum extends object">
import type { ChartTemporalValue } from '@sectile/chart/contract'
import { ChartCartesian, ChartInterval, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { computed } from 'vue'
import type { ChartAxisOptions, ChartCategoryField, FieldOf } from './cartesian-series'
import { chartCategory, chartFieldValue, chartTime, useChartRowLabel, useChartRows, type ChartRowsProps, type ChartTooltipSlots } from './chart-data'
import type { ChartGrid, ChartPainters } from './chart-painter'
import { plotGuides } from './painters/plot-guides'
import { paintIntervals } from './painters/rectangles'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { rectangle: paintIntervals }, guides: [plotGuides] }
const props = withDefaults(defineProps<ChartRowsProps<Datum, 'interval'> & {
  lane?: ChartCategoryField<NoInfer<Datum>>
  start?: FieldOf<NoInfer<Datum>, ChartTemporalValue>
  end?: FieldOf<NoInfer<Datum>, ChartTemporalValue>
  timeAxis?: ChartAxisOptions
  laneAxis?: ChartAxisOptions
  grid?: ChartGrid
}>(), { tooltip: false })
defineSlots<ChartTooltipSlots>()
const rowLabel = useChartRowLabel(() => rows.value.flatMap(({ start, end }) => [start, end]))

const { rows, datumLabel } = useChartRows(props, row => {
  const lane = chartFieldValue(row, props.lane ?? 'lane')
  const start = chartTime(chartFieldValue(row, props.start ?? 'start'))
  const end = chartTime(chartFieldValue(row, props.end ?? 'end'))
  // Rows without both times are absent; a reversed interval reaches the chart owner, which rejects it.
  if (chartCategory(lane) && start !== undefined && end !== undefined) return { lane, start: new Date(start), end: new Date(end) }
  return undefined
}, ({ lane, start, end }) => rowLabel(lane, start, end))
const domain = computed(() => ({ kind: 'categorical' as const, values: [...new Set(rows.value.map(row => row.lane))].reverse() }))
const laneTicks = computed(() => {
  const configured = props.laneAxis?.domain
  const lanes = typeof configured === 'object' && configured.kind === 'categorical' ? configured.values : domain.value.values
  return Math.max(1, lanes.length)
})
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="datumLabel" :styles :animate :tooltip :grid kind="interval">
    <ChartCartesian>
      <ChartXAxis v-bind="timeAxis" id="time" scale="temporal" />
      <ChartYAxis :domain :ticks="laneTicks" v-bind="laneAxis" id="lane" scale="categorical" />
      <ChartInterval id="intervals" :data="rows" x-axis="time" y-axis="lane"
        :get-start="row => row.start" :get-end="row => row.end" :get-lane="row => row.lane" />
    </ChartCartesian>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
