<script setup lang="ts">
import { computed, provide, type Component } from "vue";
import { ChartRenderer, type ChartRootSlotProps } from "@sectile/vue/chart";
import { UIChart, type ChartAppearanceProps } from "./chart";
import type { ChartID, ChartTooltipSlots } from "./chart-data";
import { chartTooltipDetailsKey, type ChartTooltipDetailsGetter } from "./chart-tooltip";
import UIChartPlot from "./UIChartPlot.vue";

const props = withDefaults(defineProps<Pick<ChartAppearanceProps, "colors" | "animate" | "grid" | "formatTick" | "tooltip" | "tooltipGroup" | "candlesticks"> & {
  root?: Component;
  label: string;
  datumLabel?: (id: ChartID) => string;
  tooltipDetails?: ChartTooltipDetailsGetter;
  adjoiningBars?: boolean;
  kind?: "distribution" | "band" | "interval" | "radar" | "hierarchy" | "sankey" | "waterfall";
}>(), { tooltip: true });
defineSlots<ChartTooltipSlots & { default?(scope: ChartRootSlotProps): unknown; overlay?(scope: ChartRootSlotProps): unknown }>();
const dom = computed(() => ({ accessibilityLabel: props.label, getAccessibleDatumLabel: props.datumLabel }));
provide(chartTooltipDetailsKey, id => props.tooltipDetails?.(id));
</script>

<template>
  <component :is="root ?? UIChart" :dom :colors :animate :grid :format-tick="formatTick" :tooltip :tooltip-group="tooltipGroup" :candlesticks
    :data-ui-chart-kind="kind">
    <template #default="scope">
      <slot v-bind="scope" />
      <UIChartPlot :data-ui-chart-adjoining-bars="adjoiningBars ? '' : undefined">
        <ChartRenderer />
        <slot name="overlay" v-bind="scope" />
      </UIChartPlot>
    </template>
    <template v-if="$slots.tooltip" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </component>
</template>
