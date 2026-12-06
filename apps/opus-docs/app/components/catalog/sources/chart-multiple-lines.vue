<script setup lang="ts">
const { tooltip = "shared" } = defineProps<{ tooltip?: boolean | "shared" }>();

const traffic = [
  { day: "월", desktop: 80, mobile: 58 },
  { day: "화", desktop: 74, mobile: 68 },
  { day: "수", desktop: 92, mobile: 71 },
  { day: "목", desktop: 88, mobile: 76 },
  { day: "금", desktop: 96, mobile: 88 },
  { day: "토", desktop: 63, mobile: 93 },
  { day: "일", desktop: 58, mobile: 78 },
];
const series = [{ field: "desktop", label: "데스크톱" }, { field: "mobile", label: "모바일" }] as const;
</script>

<template>
  <UILineChart label="기기별 주간 방문 수" :data="traffic" :series :tooltip
    :x="{ field: 'day', scale: 'categorical' }"
    :y="{ label: '방문 (천 회)', domain: { kind: 'numeric', minimum: 40, maximum: 100 }, ticks: 4 }" />
</template>
