<script setup lang="ts">
const samples = [
  { id: "store", route: "스토어", summary: [80, 115, 142, 201, 300] },
  { id: "orders", route: "주문", summary: [90, 153, 215, 274, 365] },
  { id: "search", route: "검색", summary: [46, 89, 131, 164, 236] },
] as const;
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '기능별 응답 시간 분포' }">
    <UIChartCartesian>
      <UIChartXAxis id="route" field="route" scale="categorical" />
      <UIChartYAxis id="latency" scale="linear" label="응답 시간" unit="ms" />
      <UIChartBoxPlot id="latencies" :data="samples" x-axis="route" y-axis="latency" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
