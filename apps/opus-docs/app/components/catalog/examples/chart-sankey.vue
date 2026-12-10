<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("sankey", {
  data: {
    stages: [
      { id: "source", nodes: [{ id: "search", label: "검색" }, { id: "referral", label: "추천" }] },
      { id: "result", nodes: [{ id: "join", label: "가입" }, { id: "leave", label: "이탈" }] },
    ],
    links: [
      { id: "search-join", source: "search", target: "join", weight: 60, label: "검색 후 가입" },
      { id: "search-leave", source: "search", target: "leave", weight: 35, label: "검색 후 이탈" },
      { id: "referral-join", source: "referral", target: "join", weight: 45, label: "추천 후 가입" },
      { id: "referral-leave", source: "referral", target: "leave", weight: 22, label: "추천 후 이탈" },
    ],
  },
});
</script>

<template>
  <UISankeyChart v-bind="chart" label="방문 경로별 가입 흐름" />
</template>
