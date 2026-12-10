<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("sankey", {
  data: {
    stages: [
      { id: "warehouse", nodes: [{ id: "서부 창고" }, { id: "동부 창고" }, ...(step >= 2 ? [{ id: "남부 창고" }] : [])] },
      { id: "delivery", nodes: [{ id: "직접 배송" }, { id: "택배" }] },
    ],
    links: [
      { id: "west-direct", source: "서부 창고", target: "직접 배송", weight: 48 },
      { id: "east-parcel", source: "동부 창고", target: "택배", weight: 36 },
      ...(step >= 1 ? [{ id: "west-parcel", source: "서부 창고", target: "택배", weight: 54 }] : []),
      ...(step >= 2 ? [{ id: "south-direct", source: "남부 창고", target: "직접 배송", weight: 43 }] : []),
    ],
  },
}));
</script>

<template>
  <UISankeyChart v-bind="chart" label="창고에서 배송 방법으로 이어지는 경로" :animate="{ update: true }" />
</template>
