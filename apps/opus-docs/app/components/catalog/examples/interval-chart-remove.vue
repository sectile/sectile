<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const origin = Date.UTC(2026, 7, 20, 9);
const chart = computed(() => createChartData("interval", {
  data: [
    { id: "backup", lane: "백업 확인", start: 0, end: 35 },
    { id: "logs", lane: "로그 정리", start: 25, end: 63 },
    { id: "system", lane: "시스템 점검", start: 51, end: 94 },
    { id: "report", lane: "결과 보고", start: 84, end: 120 },
  ].slice(step).map(task => ({ ...task, start: origin + task.start * 60_000, end: origin + task.end * 60_000 })),
}));
</script>

<template>
  <UIIntervalChart v-bind="chart" label="진행 중인 정기 점검 일정"
    :time-axis="{ label: '시간', domain: { kind: 'temporal', minimum: origin, maximum: origin + 7_200_000 } }"
    :animate="{ update: true }" />
</template>
