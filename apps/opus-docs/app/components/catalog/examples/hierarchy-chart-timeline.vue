<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const areas = ["호스팅", "고객 지원", "제품", "연구"];
const snapshots = [[58, 22, 13, 7], [23, 57, 12, 8], [10, 15, 63, 12], [9, 13, 22, 56], [26, 14, 47, 13]];
const chart = computed(() => createChartData("hierarchy", {
  data: [
    { id: "budget", parentID: null, label: "예산" },
    { id: "operations", parentID: "budget", label: "운영" },
    { id: "product", parentID: "budget", label: "개발" },
    ...areas.map((label, index) => ({ id: label, parentID: index < 2 ? "operations" : "product", label, weight: snapshots[step]![index]! })),
  ],
}));
</script>

<template>
  <UIHierarchyChart v-bind="chart" label="시점별 부문 예산 비중" :animate="{ update: true }" />
</template>
