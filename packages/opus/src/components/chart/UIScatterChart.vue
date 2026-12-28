<script setup lang="ts" generic="Datum extends object">
import { ChartCartesian, ChartScatter, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import type { ChartAxisInputValue } from '@sectile/chart/contract'
import { computed } from 'vue'
import { chartAxisValue, type ChartValueField } from './cartesian-series'
import { chartFieldValue, useChartRowLabel, useChartRows, type ChartFieldAxis, type ChartRowsProps, type ChartTooltipSlots } from './chart-data'
import type { ChartPainters } from './chart-painter'
import { paintCells } from './painters/cells'
import { plotGuides } from './painters/plot-guides'
import { paintPoints } from './painters/points'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { point: paintPoints, cell: paintCells }, guides: [plotGuides] }
const props = withDefaults(defineProps<ChartRowsProps<Datum, 'point' | 'cell'> & {
  x?: ChartFieldAxis<NoInfer<Datum>, ChartAxisInputValue | null | undefined>
  y?: ChartFieldAxis<NoInfer<Datum>, ChartAxisInputValue | null | undefined>
  size?: { field: ChartValueField<NoInfer<Datum>>; maximumRadius: number; domainMaximum?: number }
  density?: boolean
}>(), { tooltip: false })
defineSlots<ChartTooltipSlots>()
const rowLabel = useChartRowLabel(() => rows.value.flatMap(({ x, y }) => [x, y]))

const { rows, datumLabel } = useChartRows(props, row => {
  const x = chartFieldValue(row, props.x?.field ?? 'x')
  const y = chartFieldValue(row, props.y?.field ?? 'y')
  const size = props.size ? row[props.size.field] : undefined
  // A row without a size is absent; negative or non-finite sizes reach the chart owner, which rejects them.
  if (chartAxisValue(x) && chartAxisValue(y) && (!props.size || typeof size === 'number')) {
    return { x, y, size: typeof size === 'number' ? size : 0 }
  }
  return undefined
}, ({ x, y, size }) => props.size ? rowLabel(x, y, size) : rowLabel(x, y))
const sizeOptions = computed(() => props.size && {
  getValue: (row: (typeof rows.value)[number]) => row.size,
  maximumRadius: props.size.maximumRadius,
  ...(props.size.domainMaximum === undefined ? {} : { domainMaximum: props.size.domainMaximum }),
})
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="datumLabel" :styles :animate :tooltip>
    <ChartCartesian>
      <ChartXAxis scale="linear" v-bind="x" field="x" id="x" />
      <ChartYAxis scale="linear" v-bind="y" field="y" id="y" />
      <ChartScatter id="points" :data="rows" x-axis="x" y-axis="y" :projection="density ? 'density' : 'raw'" v-bind="sizeOptions === undefined ? {} : { size: sizeOptions }" />
    </ChartCartesian>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
