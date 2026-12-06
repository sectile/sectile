<script setup lang="ts">
const changes = [
  { id: "receipts", category: "매출", role: "change", delta: 42 },
  { id: "shipping", category: "배송비", role: "change", delta: -18 },
  { id: "refunds", category: "환불", role: "change", delta: -8 },
  { id: "balance", category: "기말 잔액", role: "total" },
] as const;
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '현금 잔액의 증감' }">
    <UIChartCartesian>
      <UIChartXAxis id="category" scale="categorical" />
      <UIChartYAxis id="amount" scale="linear" label="금액" unit="만 원" />
      <UIChartWaterfall id="balance" :data="changes" :opening-value="60" x-axis="category" y-axis="amount" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
