<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("waterfall", {
  data: [
    { id: "receipts", category: "매출", role: "change", delta: 42 },
    { id: "shipping", category: "배송비", role: "change", delta: -18 },
    { id: "refunds", category: "환불", role: "change", delta: -8 },
    { id: "balance", category: "기말 잔액", role: "total" },
  ],
  styles: { rise: "#25816d", fall: "#b85d49", total: "#5b53a7" },
});
</script>

<template>
  <UIWaterfallChart v-bind="chart" label="현금 잔액의 증감" :opening-value="60"
    :value-axis="{ label: '금액', unit: '만 원' }" />
</template>
