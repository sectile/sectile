<script lang="ts">
export const reductions = ["mean", "minimum", "maximum"] as const;
export type Reduction = (typeof reductions)[number];
export const reductionLabels: Record<Reduction, string> = { mean: "평균", minimum: "최솟값", maximum: "최댓값" };

const regions = ["서울", "도쿄", "싱가포르"];
const hours = ["08시", "10시", "12시", "14시", "16시", "18시"];
const typicalLatencies = [
  [32, 46, 64, 72, 58, 36],
  [43, 55, 98, 126, 78, 51],
  [62, 80, 107, 140, 155, 93],
];
const latencyOffsets = [
  [-12, -4, 5, 11],
  [-20, -7, 8, 19],
  [-6, -2, 3, 5],
];
const cells = regions.flatMap((region, row) => hours.map((hour, column) => ({
  region,
  hour,
  latencies: latencyOffsets[(row + column) % latencyOffsets.length]!
    .map(offset => typicalLatencies[row]![column]! + offset),
})));
export const samples = cells.flatMap(({ region, hour, latencies }, index) =>
  latencies.map((latency, run) => ({ id: `${index}-${run}`, region, hour, latency })));

export function aggregateLatency(latencies: readonly number[], reduction: Reduction) {
  if (reduction === "minimum") return Math.min(...latencies);
  if (reduction === "maximum") return Math.max(...latencies);
  return latencies.reduce((sum, latency) => sum + latency, 0) / latencies.length;
}
</script>

<script setup lang="ts">
import { computed } from "vue";

const { reduction = "mean" } = defineProps<{ reduction?: Reduction }>();
const renderedCells = defineModel<number>("renderedCells");
const label = computed(() => `${reductionLabels[reduction]} 응답 시간 (ms)`);
const range = computed(() => {
  const values = cells.map(cell => aggregateLatency(cell.latencies, reduction));
  return { minimum: Math.min(...values), maximum: Math.max(...values) };
});
const renderPolicy = { type: "fixed", maximumRepresentatives: cells.length } as const;
</script>

<template>
  <UIChart :dom="{
    accessibilityLabel: '지역과 시간대별 응답 시간 집계',
    renderPolicy,
    onProjectionChange: ({ diagnostics }) => { renderedCells = diagnostics.emittedPrimitives; },
  }">
    <template #default>
      <UIChartCartesian>
        <UIChartXAxis id="hour" scale="categorical" field="hour" :ticks="hours.length" />
        <UIChartYAxis id="region" scale="categorical" field="region" :ticks="regions.length"
          :domain="{ kind: 'categorical', values: [...regions].reverse() }" />
        <UIChartHeatmap id="latency" :data="samples" x-axis="hour" y-axis="region" value-field="latency"
          :projection="{ kind: 'aggregate', reduction }" :label />
      </UIChartCartesian>
      <UIChartScaleLegend :label v-bind="range" />
      <UIChartPlot><UIChartRenderer /></UIChartPlot>
    </template>
    <template #tooltip="{ title, value, aggregate }">
      <strong>{{ title }}</strong>
      <div class="ui-chart-tooltip__value">
        <span>{{ reductionLabels[reduction] }}</span><strong>{{ value }}ms</strong>
      </div>
      <span v-if="aggregate">측정 {{ aggregate.count }}건</span>
    </template>
  </UIChart>
</template>
