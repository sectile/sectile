<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const readings = [22, 24, 26, 29, 28, 25, 24];
const revisions = [[0, 11], [-5, 4], [4, 10], [7, 4], [1, 2]] as const;
const chart = computed(() => createChartData("band", {
  data: readings.map((expected, index) => {
    const [shift, spread] = revisions[step]!;
    return { id: index, x: index + 1, lower: expected + shift - spread, upper: expected + shift + spread };
  }),
  x: { label: "예보일", unit: "일차", ticks: 7 },
}));
</script>

<template>
  <UIBandChart v-bind="chart" label="일별 예상 기온 범위" :y="{ label: '기온', unit: '°C', domain: { kind: 'numeric', minimum: 5, maximum: 45 } }"
    :animate="{ update: true }" />
</template>
