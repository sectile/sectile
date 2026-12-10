<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const requests = [[34, 31, 41], [164, 87, 53], [191, 176, 68], [92, 36, 83], [126, 146, 155]];
const errors = [[0.2, 0.3, 0.4], [1.4, 0.7, 0.3], [2.7, 2.2, 0.8], [0.7, 2.9, 0.5], [0.4, 0.8, 0.6]];
const chart = computed(() => createChartData("combo", {
  data: ["검색", "결제", "알림"].map((x, id) => ({ id, x, requests: requests[step]![id]!, errors: errors[step]![id]! })),
  series: [{ field: "requests", kind: "bar", label: "처리량" }, { field: "errors", kind: "line", axis: "secondary", label: "오류율" }],
}));
</script>

<template>
  <UIComboChart v-bind="chart" label="기능별 처리량과 오류율"
    :y="{ label: '처리량', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 200 } }"
    :secondary-y="{ label: '오류율', unit: '%', domain: { kind: 'numeric', minimum: 0, maximum: 3 } }" :animate="{ update: true }" />
</template>
