<script setup lang="ts">
import { createChartData } from "@connextable/ui";
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const schedules = [[[0, 14], [16, 43], [45, 61]], [[0, 46], [47, 62], [64, 80]], [[0, 23], [24, 70], [72, 90]], [[0, 12], [14, 36], [38, 97]], [[0, 15], [17, 43], [45, 66]]] as const;
const lanes = ["원인 분석", "복구 작업", "회복 확인"];
const origin = Date.UTC(2026, 7, 12, 9);
const chart = computed(() => createChartData("interval", {
  data: schedules[step]!.map(([start, end], id) => ({ id, lane: lanes[id]!, start: origin + start * 60_000, end: origin + end * 60_000 })),
}));
</script>

<template>
  <UIIntervalChart v-bind="chart" label="장애 대응 작업 일정" :time-axis="{ label: '시간', domain: { kind: 'temporal', minimum: origin, maximum: origin + 6_000_000 } }"
    :lane-axis="{ domain: { kind: 'categorical', values: [...lanes].reverse() } }" :animate="{ update: true }" />
</template>
