<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("histogram", {
  data: [
    [43, 47, 51, 54, 62, 69, 72, 87],
    [51, 55, 57, 66, 77, 81],
    [44, 48, 59, 60, 62],
  ].slice(0, step + 1).flat(),
}));
</script>

<template>
  <UIHistogramChart v-bind="chart" label="수집한 요청의 응답 시간 분포" :bin-width="10" :x-axis="{ unit: 'ms' }"
    :y-axis="{ label: '빈도', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 7 } }" :animate="{ update: true }" />
</template>
