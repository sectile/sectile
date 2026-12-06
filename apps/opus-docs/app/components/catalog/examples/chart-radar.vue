<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("radar", {
  data: {
    domain: { minimum: 0, maximum: 100 },
    spokes: [
      { id: "speed", label: "속도" },
      { id: "accuracy", label: "정확성" },
      { id: "stability", label: "안정성" },
      { id: "usability", label: "사용성" },
    ],
    series: [
      { id: "before", label: "개선 전", values: [
        { id: "before-speed", spokeID: "speed", value: 57 },
        { id: "before-accuracy", spokeID: "accuracy", value: 83 },
        { id: "before-stability", spokeID: "stability", value: 69 },
        { id: "before-usability", spokeID: "usability", value: 71 },
      ] },
      { id: "after", label: "개선 후", fill: true, values: [
        { id: "after-speed", spokeID: "speed", value: 73 },
        { id: "after-accuracy", spokeID: "accuracy", value: 92 },
        { id: "after-stability", spokeID: "stability", value: 85 },
        { id: "after-usability", spokeID: "usability", value: 68 },
      ] },
    ],
  },
});
</script>

<template>
  <UIRadarChart v-bind="chart" label="서비스 개선 전후의 지표별 평가 점수" />
</template>
