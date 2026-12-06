<script lang="ts">
const months = ["4월", "5월", "6월", "7월", "8월", "9월"];

export const counts = [142, 155, 182, 210, 195, 220];

export const revised = [142, 155, 196, 228, 267, 295];

export const targets = months.map((month, index) => ({ id: `target-${index}`, month, value: 160 + index * 22 }));
</script>

<script setup lang="ts">
import { computed } from "vue";

const { updated = false } = defineProps<{ updated?: boolean }>();

const orders = computed(() => months.map((month, index) => ({
  id: `orders-${index}`,
  month,
  value: (updated ? revised : counts)[index]!,
})));
</script>

<template>
  <UIChart :animate="{ update: true }" tooltip="shared" :dom="{ accessibilityLabel: '주문 실적 집계와 목표' }">
    <UIChartLegend :items="[{ label: '주문 실적' }, { label: '목표' }]" />
    <UIChartCartesian>
      <UIChartXAxis id="month" scale="categorical" field="month" :ticks="months.length" />
      <UIChartYAxis id="count" scale="linear" field="value" :domain="{ kind: 'numeric', minimum: 0, maximum: 320 }" :ticks="5" label="주문 수" unit="건" />
      <UIChartBar id="orders" :data="orders" label="주문 실적" x-axis="month" y-axis="count" />
      <UIChartLine id="targets" :data="targets" label="목표" x-axis="month" y-axis="count" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
