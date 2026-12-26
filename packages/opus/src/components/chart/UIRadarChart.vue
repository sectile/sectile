<script setup lang="ts">
import { tryCreateChartRadarController, type ChartRadarDefinition } from '@sectile/chart/radar'
import { computed, provide } from 'vue'
import { useChartRowLabel, type ChartID, type ChartTooltipSlots, type DataChartProps } from './chart-data'
import { useChartDefinition } from './chart-definition'
import UIChartLegend from './UIChartLegend.vue'
import { chartSeriesIDsKey } from './chart.style'
import UIDataChartFrame from './UIDataChartFrame.vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<DataChartProps<'line' | 'point' | 'area'> & {
  data: ChartRadarDefinition
  legend?: boolean
}>(), { tooltip: false, legend: true })
defineSlots<ChartTooltipSlots>()

const { chart, components } = useChartDefinition(
  () => props.data,
  tryCreateChartRadarController<ChartID>,
  (chart, definition) => chart.replace(definition),
)
const legendItems = computed(() => props.data.series.map(series => ({ label: series.label ?? String(series.id), series: series.id, mark: 'line' as const })))
provide(chartSeriesIDsKey, computed(() => props.data.series.map(series => series.id)))
const rowLabel = useChartRowLabel()
function labelDatum(id: ChartID) {
  const value = chart.value?.getDatum(id)
  return value ? rowLabel(value.seriesLabel, value.spokeLabel, value.value) : String(id)
}
function tooltipDetails(id: ChartID) {
  const datum = chart.value?.getDatum(id)
  if (datum) return { title: datum.spokeLabel, series: datum.seriesLabel, seriesID: datum.seriesID, value: datum.value }
  return undefined
}
</script>

<template>
  <component :is="components.Provider" v-if="components">
    <UIDataChartFrame v-bind="$attrs" :root="components.Root" :label :styles :animate :tooltip :datum-label="labelDatum" :tooltip-details="tooltipDetails" kind="radar">
      <UIChartLegend v-if="legend" :items="legendItems" />
      <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
    </UIDataChartFrame>
  </component>
  <div v-else v-bind="$attrs" role="img" :aria-label="label" />
</template>
