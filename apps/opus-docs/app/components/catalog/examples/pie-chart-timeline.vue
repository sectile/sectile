<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const channels = ["검색", "추천", "직접 방문", "캠페인"];
const snapshots = [[115, 35, 20, 15], [46, 132, 23, 18], [38, 53, 148, 24], [54, 44, 32, 155], [96, 83, 57, 75]];
const chart = computed(() => createChartData("pie", {
  data: channels.map((label, id) => ({ id, label, value: snapshots[step]![id]! })),
}));
</script>

<template>
  <UIPieChart v-bind="chart" label="월별 방문 경로 비중" :inner-radius="0.58" :center="{ label: '전체 방문' }" :animate="{ update: true }" />
</template>
