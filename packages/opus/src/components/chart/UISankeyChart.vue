<script setup lang="ts">
import { tryCreateChartFlowController, type ChartFlowDefinition } from '@sectile/chart/flow'
import { ChartProvider } from '@sectile/vue/chart'
import { provide } from 'vue'
import { chartMarkNamesKey } from './chart.style'
import { useChartRowLabel, type ChartID, type ChartTooltipSlots, type DataChartProps } from './chart-data'
import { useChartDefinition } from './chart-definition'
import { withMarkDetails } from './chart-mark-details'
import { createChartMarkNames } from './chart-mark-names'
import type { ChartPainters } from './chart-painter'
import { paintPolygons } from './painters/polygons'
import { paintNodes } from './painters/rectangles'
import UIDataChartFrame from './UIDataChartFrame.vue'

defineOptions({ inheritAttrs: false })
const painters: ChartPainters = { marks: { rectangle: paintNodes, polygon: paintPolygons }, guides: [] }
const props = withDefaults(defineProps<DataChartProps<'node' | 'link'> & { data: ChartFlowDefinition }>(), { tooltip: false })
defineSlots<ChartTooltipSlots>()

const chart = useChartDefinition(
  () => props.data,
  definition => {
    const result = tryCreateChartFlowController<ChartID>(definition)
    return result.ok ? { ...result, value: withMarkDetails(result.value) } : result
  },
  (chart, definition) => chart.replace(definition),
)
provide(chartMarkNamesKey, createChartMarkNames)
const rowLabel = useChartRowLabel()
function labelDatum(id: ChartID) {
  const flow = chart.value?.getDatum(id)
  return flow ? rowLabel(flow.label, flow.weight) : String(id)
}
const nodeName = (id: ChartID) => chart.value?.getDatum(id)?.label ?? ''
function tooltipDetails(id: ChartID) {
  const datum = chart.value?.getDatum(id)
  if (!datum) return
  const title = datum.kind === 'link' ? `${nodeName(datum.source)} → ${nodeName(datum.target)}` : datum.label
  return { title, value: datum.weight }
}
</script>

<template>
  <ChartProvider v-if="chart" :controller="chart.controller">
    <UIDataChartFrame v-bind="$attrs" :painters :label :styles :animate :tooltip :datum-label="labelDatum" :tooltip-details="tooltipDetails" kind="sankey">
      <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
    </UIDataChartFrame>
  </ChartProvider>
  <div v-else v-bind="$attrs" role="img" :aria-label="label" />
</template>
