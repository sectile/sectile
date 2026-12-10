<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const batches = [
  [63, 71, 74, 77, 82, 83, 84, 86, 87, 89, 92, 94, 97, 104],
  [51, 55, 57, 61, 62, 63, 64, 65, 66, 71, 72, 76, 85, 91],
  [38, 42, 43, 45, 47, 48, 49, 51, 52, 54, 56, 58, 65, 73],
  [23, 26, 28, 30, 31, 32, 34, 35, 37, 38, 43, 45, 47, 52],
  [20, 21, 22, 23, 24, 25, 27, 29, 30, 31, 34, 35, 36, 44],
];
const chart = computed(() => createChartData("histogram", { data: [19, ...batches[step]!, 109] }));
</script>

<template>
  <UIHistogramChart v-bind="chart" label="배포 이후 응답 시간 분포" :bin-width="10" :x-axis="{ label: '응답 시간', unit: 'ms' }"
    :y-axis="{ label: '빈도', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 8 } }" :animate="{ update: true }" />
</template>
