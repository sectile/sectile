<script setup lang="ts">
const { delay = 200 } = defineProps<{ delay?: number }>();

const orders = [
  { id: "mon", day: "월", count: 42, target: 45 },
  { id: "tue", day: "화", count: 56, target: 50 },
  { id: "wed", day: "수", count: 48, target: 50 },
  { id: "thu", day: "목", count: 63, target: 55 },
  { id: "fri", day: "금", count: 71, target: 60 },
];
const targets = orders.map(({ id, day, target }) => ({ id: `target-${id}`, day, count: target }));
</script>

<template>
  <UIChart :animate="{ enter: { delay }, leave: true, threshold: 0.7 }" tooltip="shared" :dom="{ accessibilityLabel: '요일별 주문 실적과 목표' }">
    <UIChartLegend :items="[{ label: '주문 실적' }, { label: '목표' }]" />
    <UIChartCartesian>
      <UIChartXAxis id="day" field="day" scale="categorical" :ticks="orders.length" />
      <UIChartYAxis id="count" field="count" scale="linear" :domain="{ kind: 'numeric', minimum: 0, maximum: 80 }" :ticks="5" label="주문 수" unit="건" />
      <UIChartBar id="orders" :data="orders" label="주문 실적" x-axis="day" y-axis="count" />
      <UIChartLine id="target" :data="targets" label="목표" x-axis="day" y-axis="count" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
