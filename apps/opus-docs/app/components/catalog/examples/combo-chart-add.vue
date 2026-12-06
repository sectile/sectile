<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("combo", {
  data: [
    { id: "morning", x: "오전", throughput: 72, errors: 0.6 },
    { id: "noon", x: "점심", throughput: 105, errors: 1.2 },
    { id: "afternoon", x: "오후", throughput: 197, errors: 2.4 },
    { id: "night", x: "야간", throughput: 85, errors: 0.4 },
  ].slice(0, step + 2),
  series: [
    { field: "throughput", kind: "bar", label: "처리량" },
    { field: "errors", kind: "line", axis: "secondary", label: "오류율" },
  ],
}));
</script>

<template>
  <UIComboChart v-bind="chart" label="마감 교대조별 처리량과 오류율"
    :y="{ unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 220 } }"
    :secondary-y="{ unit: '%', domain: { kind: 'numeric', minimum: 0, maximum: 3 } }" :animate="{ update: true }" />
</template>
