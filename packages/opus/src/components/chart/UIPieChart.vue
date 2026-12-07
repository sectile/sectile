<script setup lang="ts" generic="Datum extends object">
import { ChartRadial } from "@sectile/vue/chart";
import { computed } from "vue";
import type { ChartCategoryField, ChartValueField } from "./cartesian-series";
import { chartCategory, chartFieldValue, chartNumber, chartRowLabel, useChartRows, type ChartRowsProps, type ChartTooltipSlots } from "./chart-data";
import { UIChartPie } from "./chart-pie";
import UIChartCenter from "./UIChartCenter.vue";
import UIChartLegend from "./UIChartLegend.vue";
import UIDataChartFrame from "./UIDataChartFrame.vue";

const props = withDefaults(defineProps<ChartRowsProps<Datum, "slice"> & {
  category?: ChartCategoryField<NoInfer<Datum>>;
  value?: ChartValueField<NoInfer<Datum>>;
  innerRadius?: number;
  outerRadius?: number;
  legend?: boolean;
  center?: { label: string; value?: string | number };
}>(), { legend: true, tooltip: true });
defineSlots<ChartTooltipSlots>();

const { rows, datumLabel } = useChartRows(props, row => {
  const category = chartFieldValue(row, props.category ?? "label");
  const value = chartFieldValue(row, props.value ?? "value");
  if (chartCategory(category) && chartNumber(value) && value >= 0) return { label: String(category), value };
}, datum => chartRowLabel(datum.label, datum.value));
const total = computed(() => rows.value.reduce((sum, row) => sum + row.value, 0));
const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
const items = computed(() => rows.value.map(({ id, label, value }) => ({ id, label, mark: "slice" as const, series: "slices",
  value: percent.format(total.value > 0 ? value / total.value : 0) })));
const outer = computed(() => chartNumber(props.outerRadius) && props.outerRadius > 0 ? Math.min(props.outerRadius, 1) : 1);
const inner = computed(() => chartNumber(props.innerRadius) && props.innerRadius > 0 && props.innerRadius < outer.value ? props.innerRadius : 0);
</script>

<template>
  <UIDataChartFrame :label :datum-label="datumLabel" :styles :animate :tooltip>
    <UIChartLegend v-if="legend" :items />
    <ChartRadial><UIChartPie id="slices" :data="rows" :inner-radius="inner" :outer-radius="outer" label-field="label" value-field="value" /></ChartRadial>
    <template v-if="center && inner" #overlay>
      <UIChartCenter :label="center.label" :value="center.value ?? total" />
    </template>
    <template v-if="$slots.tooltip" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
