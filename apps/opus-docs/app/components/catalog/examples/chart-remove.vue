<script setup lang="ts">
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const start = Date.UTC(2026, 7, 12, 14);
const excluded = [new Set<number>(), new Set([2]), new Set([1, 2])];
const series = computed(() => ({
  label: "요청 건수",
  data: [22, 81, 95, 50, 46].map((requests, id) => ({ id, time: start + id * 600_000, requests }))
    .filter(({ id }) => !excluded[step]!.has(id)),
  x: { field: "time", scale: "temporal", domain: { kind: "temporal", minimum: start, maximum: start + 2_400_000 } },
  y: { field: "requests", unit: "건", domain: { kind: "numeric", minimum: 0, maximum: 100 } },
} as const));
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '수집 오류를 제외한 요청 건수' }" :series :animate="{ update: true }" />
</template>
