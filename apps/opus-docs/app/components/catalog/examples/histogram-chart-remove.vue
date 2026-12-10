<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("histogram", {
  data: [
    [21, 26, 29, 31, 33, 38, 40, 47, 54, 57, 61],
    [74, 80, 85, 90],
    [111, 113, 118, 120],
  ].slice(0, 3 - step).flat(),
}));
</script>

<template>
  <UIHistogramChart v-bind="chart" label="유효한 요청의 응답 시간 분포" :bin-width="10" :x-axis="{ unit: 'ms' }"
    :y-axis="{ label: '빈도', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 5 } }" :animate="{ update: true }" />
</template>
