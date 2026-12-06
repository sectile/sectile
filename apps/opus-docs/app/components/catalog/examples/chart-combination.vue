<script setup lang="ts">
import { createChartData } from "@connextable/ui";

const chart = createChartData("combo", {
  data: [37, 48, 44, 63, 57, 74].map((count, index) => ({ id: index, x: `${index + 1}월`, count, target: 42 + index * 5 })),
  series: [{ field: "count", kind: "bar", label: "처리 건수" }, { field: "target", kind: "line", label: "월별 목표" }],
});
</script>

<template>
  <UIComboChart v-bind="chart" label="월별 처리 건수와 목표"
    :y="{ label: '건수', domain: { kind: 'numeric', minimum: 0, maximum: 80 }, ticks: 5 }" />
</template>
