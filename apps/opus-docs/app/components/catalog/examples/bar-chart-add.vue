<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const count = [2, 3, 5];
const chart = computed(() => createChartData("bar", {
  data: [
    { id: "main", branch: "본점", orders: 92 },
    { id: "jongno", branch: "종로점", orders: 68 },
    { id: "seongsu", branch: "성수점", orders: 114 },
    { id: "mapo", branch: "마포점", orders: 78 },
    { id: "gangnam", branch: "강남점", orders: 138 },
  ].slice(0, count[step]),
  category: "branch",
  series: [{ field: "orders", label: "주문" }],
}));
</script>

<template>
  <UIBarChart v-bind="chart" label="영업 지점별 주문"
    :value-axis="{ unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 150 } }" :animate="{ update: true }" />
</template>
