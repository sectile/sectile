<script lang="ts">
const incidents = [
  { reason: "타임아웃", count: 183 },
  { reason: "외부 서비스", count: 118 },
  { reason: "인증", count: 74 },
  { reason: "용량 제한", count: 46 },
  { reason: "입력 검증", count: 31 },
  { reason: "기타", count: 18 },
];

export const total = incidents.reduce((sum, row) => sum + row.count, 0);

let cumulative = 0;

export const trend = incidents.map(row => {
  cumulative += row.count;
  return { ...row, id: row.reason, percent: 100 * cumulative / total };
});

export const number = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });
</script>

<script setup lang="ts">
const series = [
  { field: "count", kind: "bar", label: "장애 건수" },
  { field: "percent", kind: "line", label: "누적 비중", axis: "secondary" },
] as const;
</script>

<template>
  <UIComboChart label="원인별 장애 건수와 누적 비중" :data="trend" :series :x="{ field: 'reason', ticks: trend.length }"
    :y="{ label: '장애', unit: '건', ticks: 5 }"
    :secondary-y="{ label: '누적 비중', unit: '%', ticks: 5, domain: { kind: 'numeric', minimum: 0, maximum: 100 } }"
    :format-tick="(value, axis) => axis.id === 'secondary' ? `${value}%` : undefined" />
</template>
