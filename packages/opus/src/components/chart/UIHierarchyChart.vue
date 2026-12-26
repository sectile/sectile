<script setup lang="ts">
import { tryCreateChartHierarchyController, type ChartHierarchyDefinition } from '@sectile/chart/hierarchy'
import { useChartRowLabel, type ChartID, type ChartTooltipSlots, type DataChartProps } from './chart-data'
import { useChartDefinition } from './chart-definition'
import { treemapSpacing, withTreemapMarks } from './chart-treemap'
import UIChartMarkLabels from './UIChartMarkLabels.vue'
import UIDataChartFrame from './UIDataChartFrame.vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<DataChartProps<'tile' | 'slice'> & {
  data: ChartHierarchyDefinition['nodes']
  layout?: ChartHierarchyDefinition['layout']
  rootID?: ChartID
  visibleDepth?: number
}>(), { layout: 'treemap', tooltip: false })
defineSlots<ChartTooltipSlots>()

const { chart, components } = useChartDefinition(
  () => ({
    nodes: props.data,
    layout: props.layout,
    treemap: treemapSpacing,
    ...(props.rootID === undefined ? {} : { rootID: props.rootID }),
    ...(props.visibleDepth === undefined ? {} : { visibleDepth: props.visibleDepth }),
  }),
  definition => {
    const result = tryCreateChartHierarchyController<ChartID>(definition)
    return result.ok ? { ...result, value: withTreemapMarks(result.value) } : result
  },
  (chart, definition) => chart.replace(definition),
)
const rowLabel = useChartRowLabel()
function labelDatum(id: ChartID) {
  const node = chart.value?.getDatum(id)
  return node ? rowLabel(node.label, node.weight) : String(id)
}
const labelMark = (id: ChartID) => chart.value?.getDatum(id)?.label ?? ''
function tooltipDetails(id: ChartID) {
  const node = chart.value?.getDatum(id)
  if (!node) return
  const path = chart.value?.getPath(id)?.map(ancestor => chart.value?.getDatum(ancestor)?.label).filter(Boolean)
  return { title: path?.join(' / ') || node.label, value: node.weight }
}
</script>

<template>
  <component :is="components.Provider" v-if="components">
    <UIDataChartFrame v-bind="$attrs" :root="components.Root" :label :styles :animate :tooltip :datum-label="labelDatum" :tooltip-details="tooltipDetails" kind="hierarchy">
      <template #overlay="{ projection }"><UIChartMarkLabels :projection layout="hierarchy" :get-label="labelMark" /></template>
      <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
    </UIDataChartFrame>
  </component>
  <div v-else v-bind="$attrs" role="img" :aria-label="label" />
</template>
