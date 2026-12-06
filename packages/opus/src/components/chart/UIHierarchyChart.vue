<script setup lang="ts">
import { tryCreateChartHierarchyController, type ChartHierarchyDefinition } from "@sectile/chart/hierarchy";
import { chartRowLabel, type ChartID, type ChartTooltipSlots, type DataChartProps } from "./chart-data";
import { useChartDefinition } from "./chart-definition";
import UIChartMarkLabels from "./UIChartMarkLabels.vue";
import UIDataChartFrame from "./UIDataChartFrame.vue";

const props = withDefaults(defineProps<DataChartProps & {
  data: ChartHierarchyDefinition["nodes"];
  layout?: ChartHierarchyDefinition["layout"];
  rootId?: ChartID;
  visibleDepth?: number;
}>(), { layout: "treemap", tooltip: true });
defineSlots<ChartTooltipSlots>();

const { chart, components, available } = useChartDefinition(
  () => ({ nodes: props.data, layout: props.layout, rootID: props.rootId, visibleDepth: props.visibleDepth }),
  tryCreateChartHierarchyController<ChartID>,
  (chart, definition) => chart.replace(definition),
);
function labelDatum(id: ChartID) {
  const node = chart.value?.getDatum(id);
  return node ? chartRowLabel(node.label, node.weight) : String(id);
}
const labelMark = (id: ChartID) => chart.value?.getDatum(id)?.label ?? "";
const parentOf = (id: ChartID) => chart.value?.getDatum(id)?.parentID;
function tooltipDetails(id: ChartID) {
  const node = chart.value?.getDatum(id);
  if (!node) return;
  const parent = node.parentID === null ? undefined : chart.value?.getDatum(node.parentID)?.label;
  return { title: parent ? `${parent} / ${node.label}` : node.label, value: node.weight };
}
</script>

<template>
  <component :is="components.Provider" v-if="available && components">
    <UIDataChartFrame :root="components.Root" :label :colors :animate :tooltip :datum-label="labelDatum" :tooltip-details="tooltipDetails" kind="hierarchy">
      <template #overlay="{ projection }"><UIChartMarkLabels :projection layout="hierarchy" :get-label="labelMark" :parent-of="parentOf" /></template>
      <template v-if="$slots.tooltip" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
    </UIDataChartFrame>
  </component>
  <div v-else role="img" :aria-label="label" />
</template>
