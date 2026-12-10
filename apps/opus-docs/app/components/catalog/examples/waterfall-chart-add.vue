<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("waterfall", {
  data: [
    ...[
      { id: "sales", category: "상품 매출", delta: 72 },
      { id: "fees", category: "수수료", delta: -18 },
      { id: "delivery", category: "운송비", delta: -26 },
      { id: "bonus", category: "보너스", delta: 44 },
    ].slice(0, step + 2),
    { id: "closing", category: "마감 잔액", role: "total" as const },
  ],
}));
</script>

<template>
  <UIWaterfallChart v-bind="chart" label="정산 반영 후 마감 잔액" :opening-value="15"
    :value-axis="{ unit: '만 원', domain: { kind: 'numeric', minimum: 0, maximum: 125 } }" :animate="{ update: true }" />
</template>
