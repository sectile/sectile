<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const { layout = "treemap" } = defineProps<{ layout?: "treemap" | "sunburst" }>();
const chart = createChartData("hierarchy", {
  data: [
    { id: "budget", parentID: null, label: "예산" },
    { id: "operations", parentID: "budget", label: "운영" },
    { id: "development", parentID: "budget", label: "제품 개발" },
    { id: "hosting", parentID: "operations", label: "인프라", weight: 33 },
    { id: "support", parentID: "operations", label: "고객 지원", weight: 17 },
    { id: "monitoring", parentID: "operations", label: "모니터링", weight: 8 },
    { id: "product", parentID: "development", label: "기능 개발", weight: 28 },
    { id: "research", parentID: "development", label: "사용자 조사", weight: 14 },
  ],
});
</script>

<template>
  <UIHierarchyChart v-bind="chart" label="부문별 예산 비중" :layout />
</template>
