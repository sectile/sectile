<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const origin = Date.UTC(2026, 7, 12, 9);
const tasks = [
  { id: "analysis", lane: "원인 분석", start: 0, end: 29 },
  { id: "repair", lane: "복구 작업", start: 22, end: 67 },
  { id: "verify", lane: "회복 확인", start: 46, end: 92 },
  { id: "notify", lane: "고객 안내", start: 53, end: 78 },
] as const;
const visible = [[0, 1], [0, 1, 2, 3], [1, 2, 3], [1, 2], [2]];
const chart = computed(() => createChartData("interval", {
  data: tasks.filter((_, index) => visible[step]!.includes(index)).map(task => ({
    ...task, start: origin + task.start * 60_000, end: origin + task.end * 60_000,
  })),
}));
</script>

<template>
  <UIIntervalChart v-bind="chart" label="표시 중인 장애 대응 작업"
    :time-axis="{ label: '시간', domain: { kind: 'temporal', minimum: origin, maximum: origin + 6_000_000 } }" :animate="{ update: true }" />
</template>
