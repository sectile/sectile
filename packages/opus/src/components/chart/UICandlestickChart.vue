<script setup lang="ts">
import { computed } from "vue";
import { ChartCartesian, ChartScatter, ChartXAxis, ChartYAxis } from "@sectile/vue/chart";
import { useLabelLanguage } from "../shared/control-labels";
import type { ChartAxisOptions } from "./cartesian-series";
import { chartNumber, chartRowLabel, chartTime, type ChartID, type ChartTooltipSlots, type DataChartProps } from "./chart-data";
import UIChartLegend from "./UIChartLegend.vue";
import UIDataChartFrame from "./UIDataChartFrame.vue";

type Candle = Readonly<{ date: Date | number; open: number; high: number; low: number; close: number }>;
const props = withDefaults(defineProps<DataChartProps<"candle"> & {
  data: readonly Candle[];
  xAxis?: ChartAxisOptions;
  yAxis?: ChartAxisOptions;
  legend?: boolean;
}>(), { tooltip: true, legend: true });
defineSlots<ChartTooltipSlots>();

const layers = { open: "open", high: "high", low: "low", close: "close" } as const;
const fields = ["open", "high", "low", "close"] as const;
const priceNames = {
  ko: { open: "시가", high: "고가", low: "저가", close: "종가", rise: "상승", fall: "하락" },
  en: { open: "Open", high: "High", low: "Low", close: "Close", rise: "Up", fall: "Down" },
};
const language = useLabelLanguage("ko");
const priceLabels = computed(() => priceNames[language.value]);
const candles = computed(() => {
  const byDate = new Map<number, Omit<Candle, "date"> & { date: number }>();
  for (const candle of props.data) {
    const date = chartTime(candle.date);
    if (date !== undefined && fields.every(field => chartNumber(candle[field])) && candle.high >= candle.low) {
      byDate.set(date, { ...candle, date });
    }
  }
  return byDate;
});
const rows = computed(() => [...candles.value.values()].sort((a, b) => a.date - b.date));
const timeDomain = computed(() => {
  const first = rows.value.at(0);
  const last = rows.value.at(-1);
  if (!first || !last) return;
  const next = rows.value[1];
  const previous = rows.value.at(-2);
  const left = next ? (next.date - first.date) / 2 : 43_200_000;
  const right = previous ? (last.date - previous.date) / 2 : 43_200_000;
  return { kind: "temporal" as const, minimum: first.date - left, maximum: last.date + right };
});
const legendItems = computed(() => [
  { label: priceLabels.value.rise, color: props.styles?.candle?.fill ?? "var(--ui-chart-rise)" },
  { label: priceLabels.value.fall, color: props.styles?.candle?.fill ?? "var(--ui-chart-fall)" },
]);
const plotStyles = computed(() => {
  const options = props.styles;
  if (!options?.byId?.size) return options;
  const byId = new Map([...options.byId].flatMap(([date, style]) =>
    fields.map(field => [`${date}:${field}`, style] as const)));
  return { ...options, byId };
});
const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 });
const dateFormat = computed(() => new Intl.DateTimeFormat(language.value, { dateStyle: "medium", timeZone: "UTC" }));
function candleLabel(id: ChartID) {
  const date = Number(String(id).split(":")[0]);
  const candle = candles.value.get(date);
  return candle ? chartRowLabel(dateFormat.value.format(date), ...fields.map(field => `${priceLabels.value[field]} ${format.format(candle[field])}`)) : String(id);
}
</script>

<template>
  <UIDataChartFrame :label :datum-label="candleLabel" :styles="plotStyles" :animate :tooltip="tooltip ? 'shared' : false" :candlesticks="layers">
    <UIChartLegend v-if="legend" :items="legendItems" />
    <ChartCartesian>
      <ChartXAxis :domain="timeDomain" v-bind="xAxis" id="date" field="date" scale="temporal" />
      <ChartYAxis v-bind="yAxis" id="price" scale="linear" />
      <ChartScatter v-for="field in fields" :key="field" :id="field" :data="rows" :label="priceLabels[field]"
        x-axis="date" y-axis="price" :get-y="row => row[field]" :get-id="row => `${row.date}:${field}`" />
    </ChartCartesian>
    <template #tooltip="datum">
      <slot v-if="$slots.tooltip" name="tooltip" v-bind="datum" />
      <template v-else-if="typeof datum.x === 'number' && candles.has(datum.x)">
        <strong>{{ dateFormat.format(datum.x) }}</strong>
        <div v-for="field in fields" :key="field" class="ui-chart-tooltip__value">
          <span>{{ priceLabels[field] }}</span><strong>{{ format.format(candles.get(datum.x)![field]) }}</strong>
        </div>
      </template>
    </template>
  </UIDataChartFrame>
</template>
