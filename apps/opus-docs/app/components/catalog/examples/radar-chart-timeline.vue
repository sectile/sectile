<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const spokes = ["속도", "정확성", "안정성", "사용성", "응답성"].map(label => ({ id: label, label }));
const results = [[33, 85, 49, 76, 30], [91, 81, 42, 68, 89], [60, 72, 92, 40, 68], [77, 91, 74, 93, 57], [94, 92, 88, 89, 93]];
const chart = computed(() => createChartData("radar", {
  data: {
    spokes, domain: { minimum: 0, maximum: 100 },
    series: [
      { id: "observed", label: "서비스 점수", fill: true, values: spokes.map(({ id: spokeID }, index) => ({ id: `score-${index}`, spokeID, value: results[step]![index]! })) },
      { id: "target", label: "목표 점수", values: spokes.map(({ id: spokeID }, index) => ({ id: `target-${index}`, spokeID, value: 80 })) },
    ],
  },
}));
</script>

<template>
  <UIRadarChart v-bind="chart" label="주차별 서비스 지표와 목표 점수" :animate="{ update: true }" />
</template>
