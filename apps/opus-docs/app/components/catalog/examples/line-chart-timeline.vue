<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const snapshots = [[28, 46, 39, 52, 44], [42, 72, 83, 78, 64], [56, 90, 43, 37, 88], [75, 35, 28, 57, 69], [68, 74, 82, 90, 93]];
const chart = computed(() => createChartData("line", {
  data: snapshots[step]!.map((actual, index) => ({ id: index, month: `${index + 4}월`, actual, target: 48 + index * 8 })),
  x: { field: "month", scale: "categorical" },
  series: [{ field: "actual", label: "실적" }, { field: "target", label: "목표" }],
}));
</script>

<template>
  <UILineChart v-bind="chart" label="월별 목표와 실적" :y="{ label: '매출', unit: '백만 원', domain: { kind: 'numeric', minimum: 0, maximum: 100 } }"
    :animate="{ update: true }" />
</template>
