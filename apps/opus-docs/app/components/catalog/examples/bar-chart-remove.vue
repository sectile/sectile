<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const soldOut = [new Set<string>(), new Set(["mug"]), new Set(["mug", "jug", "tray"])];
const chart = computed(() => createChartData("bar", {
  data: [
    { id: "mug", product: "머그컵", orders: 124 },
    { id: "jug", product: "유리병", orders: 103 },
    { id: "plate", product: "접시", orders: 86 },
    { id: "tray", product: "트레이", orders: 68 },
    { id: "bowl", product: "샐러드볼", orders: 52 },
  ].filter(({ id }) => !soldOut[step]!.has(id)),
  category: "product",
  series: [{ field: "orders", label: "주문" }],
}));
</script>

<template>
  <UIBarChart v-bind="chart" label="재고가 있는 상품의 주문 순위" orientation="horizontal" :legend="false"
    :value-axis="{ unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 150 } }" :animate="{ update: true }" />
</template>
