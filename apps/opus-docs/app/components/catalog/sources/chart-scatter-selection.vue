<script lang="ts">
import type { Chart } from "@connextable/ui";

export type Selection = NonNullable<InstanceType<typeof Chart>["$props"]["modelValue"]>;

const samples = [
  [8, 44], [12, 51], [16, 39], [21, 67], [24, 58], [27, 83],
  [33, 61], [37, 94], [41, 78], [44, 122], [50, 87], [55, 115],
  [59, 134], [63, 99], [66, 142], [70, 119], [73, 154], [78, 163],
].map(([load, latency], id) => ({ id, load: load!, latency: latency! }));

const axes = ["load", "latency"] as const;
const loadLimit = 80;
const latencyLimit = 180;

export const slowRequests: Selection = {
  type: "domain-region",
  xAxisID: "load",
  xStart: 0,
  xEnd: loadLimit,
  yAxisID: "latency",
  yStart: 120,
  yEnd: latencyLimit,
};

export function samplesInSelection(selection: Selection) {
  if (selection.type === "points") return samples.filter(sample => selection.ids.includes(sample.id));
  if (selection.type !== "domain-region") return [];
  const minimumLoad = Math.min(selection.xStart, selection.xEnd);
  const maximumLoad = Math.max(selection.xStart, selection.xEnd);
  const minimumLatency = Math.min(selection.yStart, selection.yEnd);
  const maximumLatency = Math.max(selection.yStart, selection.yEnd);
  return samples.filter(({ load, latency }) =>
    load >= minimumLoad && load <= maximumLoad && latency >= minimumLatency && latency <= maximumLatency);
}
</script>

<script setup lang="ts">
const selection = defineModel<Selection>({ default: () => ({ type: "points", ids: [] }) });

const dom = {
  accessibilityLabel: "부하와 응답 시간에서 요청 구간 선택",
  getAccessibleDatumLabel(id: string | number) {
    const sample = samples.find(row => row.id === id);
    return sample ? `동시 요청 ${sample.load}건, 응답 시간 ${sample.latency}ms` : String(id);
  },
};
</script>

<template>
  <UIChart v-model="selection" :dom>
    <UIChartCartesian>
      <UIChartXAxis id="load" scale="linear" field="load" label="동시 요청 (건)"
        :domain="{ kind: 'numeric', minimum: 0, maximum: loadLimit }">
        <UIChartAxisView />
      </UIChartXAxis>
      <UIChartYAxis id="latency" scale="linear" field="latency" label="응답 시간 (ms)"
        :domain="{ kind: 'numeric', minimum: 0, maximum: latencyLimit }">
        <UIChartAxisView />
      </UIChartYAxis>
      <UIChartScatter id="requests" :data="samples" x-axis="load" y-axis="latency" />
      <UIChartNavigation :axes drag="select" keyboard />
      <UIChartExternalViewControls />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
