<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const stages = [
  { id: "source", nodes: [{ id: "검색" }, { id: "추천" }, { id: "캠페인" }] },
  { id: "result", nodes: [{ id: "가입" }, { id: "이탈" }] },
];
const routes = [["검색", "가입"], ["검색", "이탈"], ["추천", "가입"], ["추천", "이탈"], ["캠페인", "가입"], ["캠페인", "이탈"]] as const;
const snapshots = [[72, 18, 23, 20, 7, 12], [20, 16, 77, 18, 9, 13], [16, 27, 18, 15, 62, 16], [31, 21, 23, 54, 12, 14], [51, 12, 39, 16, 40, 8]];
const chart = computed(() => createChartData("sankey", {
  data: { stages, links: routes.map(([source, target], id) => ({ id, source, target, weight: snapshots[step]![id]!, label: `${source} 후 ${target}` })) },
}));
</script>

<template>
  <UISankeyChart v-bind="chart" label="주차별 가입 경로 흐름" :animate="{ update: true }" />
</template>
