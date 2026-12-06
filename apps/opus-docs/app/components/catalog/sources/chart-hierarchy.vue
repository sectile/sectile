<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const { layout = "treemap" } = defineProps<{ layout?: "treemap" | "sunburst" }>();
const chart = createChartData("hierarchy", {
  data: [
    { id: "budget", parentID: null, label: "예산" },
    { id: "operations", parentID: "budget", label: "운영" },
    { id: "development", parentID: "budget", label: "개발" },
    { id: "hosting", parentID: "operations", label: "호스팅", weight: 35 },
    { id: "support", parentID: "operations", label: "고객 지원", weight: 25 },
    { id: "product", parentID: "development", label: "제품", weight: 30 },
    { id: "research", parentID: "development", label: "연구", weight: 10 },
  ],
});
</script>

<template>
  <UIHierarchyChart v-bind="chart" label="부문별 예산 비중" :layout />
</template>
