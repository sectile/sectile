<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const weeks = [
  [[80, 125, 170, 220, 300], [100, 150, 188, 236, 320], [55, 83, 110, 148, 209]],
  [[46, 58, 68, 82, 110], [92, 145, 178, 235, 300], [47, 68, 98, 130, 180]],
  [[50, 65, 76, 88, 121], [56, 73, 89, 103, 130], [108, 168, 212, 274, 340]],
  [[46, 53, 67, 77, 102], [65, 85, 115, 142, 181], [59, 76, 105, 132, 189]],
  [[32, 42, 53, 65, 86], [38, 52, 65, 83, 109], [39, 58, 71, 89, 115]],
] as const;
const chart = computed(() => createChartData("box-plot", {
  data: ["목록", "상세", "검색"].map((category, id) => ({ id, category, summary: weeks[step]![id]! })),
}));
</script>

<template>
  <UIBoxPlotChart v-bind="chart" label="기능별 응답 시간 편차" :value-axis="{ label: '응답 시간', unit: 'ms', domain: { kind: 'numeric', minimum: 0, maximum: 350 } }"
    :animate="{ update: true }" />
</template>
