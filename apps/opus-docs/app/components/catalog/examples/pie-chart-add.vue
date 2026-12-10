<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("pie", {
  data: [
    { id: "search", label: "검색", value: 145 },
    { id: "direct", label: "직접 방문", value: 68 },
    { id: "referral", label: "추천", value: 125 },
    { id: "campaign", label: "캠페인", value: 87 },
  ].slice(0, step + 2),
}));
</script>

<template>
  <UIPieChart v-bind="chart" label="유입 경로별 방문" :inner-radius="0.58"
    :center="{ label: '전체 방문' }" :animate="{ update: true }" />
</template>
