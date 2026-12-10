<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("sankey", {
  data: {
    stages: [
      { id: "request", nodes: [{ id: "전화" }, { id: "이메일" }, { id: "웹" }] },
      { id: "resolution", nodes: [{ id: "온라인 지원" }, { id: "방문 지원" }] },
    ],
    links: ([
      { id: "call-online", source: "전화", target: "온라인 지원", weight: 37 },
      { id: "mail-online", source: "이메일", target: "온라인 지원", weight: 29 },
      { id: "web-visit", source: "웹", target: "방문 지원", weight: 43 },
      { id: "mail-visit", source: "이메일", target: "방문 지원", weight: 28 },
      { id: "call-visit", source: "전화", target: "방문 지원", weight: 51 },
    ] as const).slice(0, 5 - step),
  },
}));
</script>

<template>
  <UISankeyChart v-bind="chart" label="운영 중인 고객 지원 경로" :animate="{ update: true }" />
</template>
