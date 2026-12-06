<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { custom = true } = defineProps<{ custom?: boolean }>();
const chart = computed(() => createChartData("pie", {
  data: [
    { id: "search", label: "검색", value: 48 },
    { id: "recommendation", label: "추천", value: 33 },
    { id: "email", label: "이메일", value: 19 },
  ],
  colors: custom ? { palette: ["#7561a7", "#50869b"], byId: new Map([["email", "#bb5681"]]) } : undefined,
}));
</script>

<template>
  <UIPieChart v-bind="chart" label="방문 경로별 비중" :inner-radius="0.58" />
</template>
