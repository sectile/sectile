<script lang="ts">
export const binWidths = [5, 10, 20] as const;
type BinWidth = (typeof binWidths)[number];

export const responses = [4, 8, 15, 18, 21, 21, 22, 26, 28, 29, 32, 34, 35, 35, 36, 38, 39, 39, 43, 44, 45, 46, 49, 52, 55, 62, 71];

export function histogramBins(width: BinWidth) {
  const count = Math.floor(Math.max(...responses) / width) + 1;
  return Array.from({ length: count }, (_, index) => {
    const minimum = index * width;
    const maximum = minimum + width;
    return {
      id: minimum,
      range: `${minimum}–${maximum}`,
      count: responses.filter(value => minimum <= value && value < maximum).length,
    };
  });
}
</script>

<script setup lang="ts">
import { computed } from "vue";

const { binWidth = 10 } = defineProps<{ binWidth?: BinWidth }>();
const bins = computed(() => histogramBins(binWidth));
const domain = computed(() => ({
  kind: "numeric" as const,
  minimum: 0,
  maximum: Math.ceil(Math.max(...bins.value.map(bin => bin.count)) / 5) * 5,
}));
</script>

<template>
  <UIChart :animate="{ update: true }" :dom="{ accessibilityLabel: '응답 시간 구간별 빈도' }">
    <UIChartCartesian>
      <UIChartXAxis id="time" scale="categorical" field="range" label="응답 시간 (초)" />
      <UIChartYAxis id="frequency" scale="linear" field="count" :domain :ticks="6" label="빈도 (건)" />
      <UIChartBar id="responses" :data="bins" x-axis="time" y-axis="frequency" />
    </UIChartCartesian>
    <UIChartPlot data-ui-chart-adjoining-bars><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
