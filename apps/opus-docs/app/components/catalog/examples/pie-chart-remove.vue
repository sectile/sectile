<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const chart = computed(() => createChartData("pie", {
  data: [
    { id: "online", label: "온라인", value: 84 },
    { id: "shop", label: "직영점", value: 59 },
    { id: "wholesale", label: "도매", value: 43 },
    { id: "popup", label: "팝업", value: 68 },
  ].slice(0, 4 - step),
}));
</script>

<template>
  <UIPieChart v-bind="chart" label="운영 중인 채널의 판매 비중" :animate="{ update: true }" />
</template>
