<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const categories = ["판매 수입", "공급 대금", "환불", "추가 정산"];
const snapshots = [[18, -12, -6, 5], [67, -19, -8, 23], [21, -52, -24, 9], [47, -21, -12, -28], [65, -28, -4, 36]];
const chart = computed(() => createChartData("waterfall", {
  data: [...categories.map((category, id) => ({ id, category, delta: snapshots[step]![id]! })), { id: 4, category: "마감 잔액", role: "total" as const }],
}));
</script>

<template>
  <UIWaterfallChart v-bind="chart" label="평일 현금 잔액의 증감" :opening-value="40"
    :value-axis="{ label: '잔액', unit: '백만 원', domain: { kind: 'numeric', minimum: -25, maximum: 125 } }" :animate="{ update: true }" />
</template>
