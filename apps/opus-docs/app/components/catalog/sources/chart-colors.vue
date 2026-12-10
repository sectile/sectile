<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const { custom = true } = defineProps<{ custom?: boolean }>();
const chart = createChartData("pie", {
  data: [
    { id: "search", label: "검색", value: 48 },
    { id: "recommendation", label: "추천", value: 33 },
    { id: "email", label: "이메일", value: 19 },
  ],
  styles: {
    palette: ["#7561a7", "#50869b"],
    byId: new Map([["email", { slice: { fill: "#bb5681" } }]]),
  },
});
</script>

<template>
  <UIPieChart v-bind="chart" :styles="custom ? chart.styles : undefined" label="방문 경로별 비중" :inner-radius="0.58" />
</template>
