<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const spokes = ["속도", "화질", "소음", "사용성", "절전"].map(label => ({ id: label, label }));
const chart = computed(() => createChartData("radar", {
  data: {
    spokes,
    domain: { minimum: 0, maximum: 100 },
    series: [
      { id: "A", ratings: [86, 82, 38, 67, 46] },
      { id: "B", ratings: [59, 73, 91, 65, 81] },
      { id: "C", ratings: [76, 55, 63, 94, 72] },
    ].slice(0, step + 1).map(({ id, ratings }) => ({
      id, label: `후보 ${id}`, fill: true,
      values: spokes.map(({ id: spokeID }, index) => ({ id: `${id}-${spokeID}`, spokeID, value: ratings[index]! })),
    })),
  },
}));
</script>

<template>
  <UIRadarChart v-bind="chart" label="제품 후보별 시험 결과" :animate="{ update: true }" />
</template>
