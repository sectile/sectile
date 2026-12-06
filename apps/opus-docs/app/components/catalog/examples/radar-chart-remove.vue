<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => {
  const measures = [
    { id: "speed", label: "속도", score: 91, target: 75 },
    { id: "accuracy", label: "정확성", score: 68, target: 82 },
    { id: "availability", label: "가용성", score: 87, target: 90 },
    { id: "cost", label: "비용", score: 42, target: 70 },
    { id: "setup", label: "설치", score: 53, target: 75 },
  ].slice(0, 5 - step);
  return createChartData("radar", {
    data: {
      spokes: measures.map(({ id, label }) => ({ id, label })),
      domain: { minimum: 0, maximum: 100 },
      series: [
        { id: "service", label: "측정 점수", fill: true, values: measures.map(({ id: spokeID, score: value }) => ({ id: `service-${spokeID}`, spokeID, value })) },
        { id: "target", label: "목표 점수", values: measures.map(({ id: spokeID, target: value }) => ({ id: `target-${spokeID}`, spokeID, value })) },
      ],
    },
  });
});
</script>

<template>
  <UIRadarChart v-bind="chart" label="운영 평가에 포함된 지표" :animate="{ update: true }" />
</template>
