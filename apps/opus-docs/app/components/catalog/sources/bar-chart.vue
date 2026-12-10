<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("bar", {
  data: [
    { id: "apr", month: "4월", online: 24, retail: 14, partner: 9 },
    { id: "may", month: "5월", online: 22, retail: 19, partner: 17 },
    { id: "jun", month: "6월", online: 40, retail: 17, partner: 28 },
    { id: "jul", month: "7월", online: 31, retail: 48, partner: 20 },
  ],
  category: "month",
  series: [
    { field: "online", label: "온라인" },
    { field: "retail", label: "매장" },
    { field: "partner", label: "제휴" },
  ],
});
</script>

<template>
  <UIBarChart v-bind="chart" label="월별 채널 주문 구성" placement="stacked"
    :value-axis="{ label: '주문 수', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 120 }, ticks: 5 }" />
</template>
