<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("waterfall", {
  data: [
    ...[
      { id: "revenue", category: "후원금", delta: 55 },
      { id: "venue", category: "대관료", delta: -22 },
      { id: "contract", category: "외주비", delta: -41 },
      { id: "event", category: "행사비", delta: -32 },
    ].slice(0, 4 - step),
    { id: "closing", category: "마감 잔액", role: "total" as const },
  ],
}));
</script>

<template>
  <UIWaterfallChart v-bind="chart" label="예정 지출을 반영한 예산 잔액" :opening-value="40"
    :value-axis="{ unit: '만 원', domain: { kind: 'numeric', minimum: 0, maximum: 110 } }" :animate="{ update: true }" />
</template>
