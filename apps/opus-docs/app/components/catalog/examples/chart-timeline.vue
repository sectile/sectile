<script setup lang="ts">
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const observations = [[20, 84, 41, 20, 76], [20, 33, 41, 20, 34], [20, 66, 62, 79, 34], [55, 77, 62, 79, 89], [52, 70, 68, 75, 81]];
const series = computed(() => ({
  label: "요청 건수",
  data: observations[step]!.map((requests, id) => ({ id, time: Date.UTC(2026, 7, 12, 14, id * 10), requests })),
  x: { field: "time", scale: "temporal", ticks: 5 },
  y: { field: "requests", domain: { kind: "numeric", minimum: 0, maximum: 100 }, label: "요청", unit: "건" },
} as const));
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '시각별 요청 건수 정정' }" :series :animate="{ update: true }" />
</template>
