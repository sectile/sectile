<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("pie", {
  data: [
    { id: "기획", value: 30, label: "기획" },
    { id: "디자인", value: 45, label: "디자인" },
    { id: "개발", value: 25, label: "개발" },
  ],
});
</script>

<template>
  <UIPieChart v-bind="chart" label="분야별 작업 비중" />
</template>
