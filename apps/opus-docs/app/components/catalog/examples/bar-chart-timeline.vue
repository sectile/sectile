<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const snapshots = [[22, 8, 34, 6], [71, 17, 54, 23], [16, 76, 12, 68], [25, 11, 30, 53], [55, 33, 9, 17]];
const chart = computed(() => createChartData("bar", {
  data: ["본점", "역삼점"].map((branch, index) => ({
    id: branch, branch, store: snapshots[step]![index * 2]!, delivery: snapshots[step]![index * 2 + 1]!,
  })),
  category: "branch",
  series: [{ field: "store", label: "매장 주문" }, { field: "delivery", label: "배달 주문" }],
}));
</script>

<template>
  <UIBarChart v-bind="chart" label="지점별 매장 및 배달 주문" placement="stacked"
    :value-axis="{ label: '주문', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 100 } }" :animate="{ update: true }" />
</template>
