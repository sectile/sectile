<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const { custom = true } = defineProps<{ custom?: boolean }>();
const chart = createChartData("combo", {
  data: [
    { id: "apr", month: "4월", orders: 62, target: 80 },
    { id: "may", month: "5월", orders: 76, target: 85 },
    { id: "jun", month: "6월", orders: 94, target: 90 },
    { id: "jul", month: "7월", orders: 101, target: 98 },
  ],
  x: { field: "month" },
  series: [
    { field: "orders", kind: "bar", label: "주문" },
    { field: "target", kind: "line", label: "목표" },
  ],
  styles: {
    bar: { widthRatio: 0.55, maxWidth: 36, cornerRadius: 9 },
    bySeries: new Map([["target", {
      line: { stroke: "#8a5426", width: 3, dash: [7, 5] },
      point: { shape: "diamond", radius: 5 },
    }]] as const),
    byId: new Map([["jun", { bar: { fill: "#3c7968" } }]]),
  },
});
</script>

<template>
  <UIComboChart v-bind="chart" :styles="custom ? chart.styles : undefined" label="월별 주문과 목표"
    :y="{ label: '주문 수', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 120 }, ticks: 5 }" />
</template>
