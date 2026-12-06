<script setup lang="ts">
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const observations = [14, 28, 49, 20, 53, 31, 12, 57, 24].map((requests, index) => ({
  id: index, time: Date.UTC(2026, 7, 12, 13, 30 + index * 10), requests,
}));
const series = computed(() => ({
  label: "요청 건수",
  data: observations.slice(step, step + 5),
  x: { field: "time", scale: "temporal", ticks: 5 },
  y: { field: "requests", domain: { kind: "numeric", minimum: 0, maximum: 60 }, label: "요청", unit: "건" },
} as const));
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '최근 50분 요청 건수' }" :series :animate="{ update: true }" />
</template>
