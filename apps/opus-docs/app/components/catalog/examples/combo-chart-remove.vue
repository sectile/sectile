<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("combo", {
  data: [
    { id: "checkout", x: "결제", throughput: 218, errors: 0.3 },
    { id: "orders", x: "주문", throughput: 145, errors: 0.7 },
    { id: "profile", x: "프로필", throughput: 114, errors: 1.3 },
    { id: "search", x: "검색", throughput: 190, errors: 1.7 },
    { id: "messages", x: "메시지", throughput: 74, errors: 2.5 },
  ].slice(0, 5 - step),
  series: [
    { field: "throughput", kind: "bar", label: "처리량" },
    { field: "errors", kind: "line", axis: "secondary", label: "오류율" },
  ],
}));
</script>

<template>
  <UIComboChart v-bind="chart" label="운영 서비스별 처리량과 오류율"
    :y="{ unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 240 } }"
    :secondary-y="{ unit: '%', domain: { kind: 'numeric', minimum: 0, maximum: 3 } }" :animate="{ update: true }" />
</template>
