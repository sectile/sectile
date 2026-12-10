<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("box-plot", {
  data: [
    { id: "store", category: "스토어", summary: [80, 115, 142, 201, 300] },
    { id: "orders", category: "주문", summary: [90, 153, 215, 274, 365] },
    { id: "search", category: "검색", summary: [46, 89, 131, 164, 236] },
  ],
});
</script>

<template>
  <UIBoxPlotChart v-bind="chart" label="기능별 응답 시간 분포" :value-axis="{ label: '응답 시간', unit: 'ms' }" />
</template>
