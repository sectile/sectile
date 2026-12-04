<script lang="ts">
import { defineComponent, watch } from "vue";
import { computed } from "vue";

type ExampleResult = Pick<Parameters<NonNullable<InstanceType<typeof import("#components")["UIChart"]>["$slots"]["default"]>>[0], "projection">;
</script>

<script setup lang="ts">
const projection = defineModel<ExampleResult["projection"]>("projection");

const readings = [
  { id: "a", load: 8, latency: 26 },
  { id: "b", load: 14, latency: 53 },
  { id: "c", load: 20, latency: 45 },
  { id: "d", load: 23, latency: 74 },
  { id: "e", load: 30, latency: 108 },
  { id: "f", load: 34, latency: 91 },
  { id: "g", load: 40, latency: 123 },
  { id: "h", load: 45, latency: 138 },
  { id: "i", load: 52, latency: 159 },
  { id: "j", load: 57, latency: 172 },
];

const vertical = defineModel<boolean>("vertical", { default: true });

const horizontal = defineModel<boolean>("horizontal", { default: true });

const dense = defineModel<boolean>("dense", { default: false });

const grid = computed(() => vertical.value
  ? (horizontal.value ? "both" : "x")
  : (horizontal.value ? "y" : "none"));

const ticks = computed(() => dense.value ? 7 : 4);

const loadDomain = { kind: "numeric", minimum: 0, maximum: 60 } as const;

const latencyDomain = { kind: "numeric", minimum: 0, maximum: 180 } as const;

const dom = {
  accessibilityLabel: "동시 요청 수와 응답 시간의 눈금 비교",
  getAccessibleDatumLabel(id: string | number) {
    const reading = readings.find(row => row.id === id);
    return reading ? `동시 요청 ${reading.load}건에 ${reading.latency} ms` : String(id);
  },
};

const ReportResult = defineComponent(
  (props: ExampleResult) => {
    watch(
      () => [props.projection] as const,
      ([value]) => { projection.value = value; },
      { immediate: true },
    );
    return () => null;
  },
  { props: ["projection"] },
);
</script>

<template>
  <UIChart v-slot="{ projection }" animate-updates :grid="grid" :dom="dom">
      <UIChartCartesian>
          <UIChartXAxis id="load" scale="linear" field="load" :domain="loadDomain" :ticks="ticks" label="동시 요청 (건)" />
          <UIChartYAxis id="latency" scale="linear" field="latency" :domain="latencyDomain" :ticks="ticks" label="응답 시간 (ms)" />
          <UIChartScatter id="readings" :data="readings" x-axis="load" y-axis="latency" label="응답 시간 (ms)" />
        </UIChartCartesian><UIChartPlot><UIChartRenderer /></UIChartPlot>
        <ReportResult :projection="projection" />
    </UIChart>
</template>
