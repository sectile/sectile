<script lang="ts">
const days = ["월", "화", "수", "목", "금", "토", "일"];
const counts = [48, 61, 53, 76, 62, 31, 27];
const daily = days.map((day, id) => ({ id, day, count: counts[id]! }));

export const lastDailyCount = daily.at(-1)!.count;
export const weeklyTotal = counts.reduce((sum, count) => sum + count, 0);
</script>

<script setup lang="ts">
import { computed } from "vue";

const { cumulative = false } = defineProps<{ cumulative?: boolean }>();

const series = computed(() => {
  let total = 0;
  const data = cumulative ? daily.map(row => {
    total += row.count;
    return { ...row, count: total };
  }) : daily;

  return {
    data,
    label: cumulative ? "누적 요청" : "일별 요청",
    x: { scale: "categorical", field: "day" },
    y: { field: "count", label: "요청 수 (건)" },
  } as const;
});
</script>

<template>
  <UIChart :animate="{ update: true }" :series :dom="{ accessibilityLabel: '주간 지원 요청 추이' }" />
</template>
