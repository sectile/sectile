<script setup lang="ts">
import { computed } from "vue";

const { step = 0 } = defineProps<{ step?: number }>();
const count = [2, 3, 5];
const series = computed(() => ({
  label: "요청 건수",
  data: [
    { id: "14:00", time: Date.UTC(2026, 7, 12, 14), requests: 20 },
    { id: "14:10", time: Date.UTC(2026, 7, 12, 14, 10), requests: 39 },
    { id: "14:20", time: Date.UTC(2026, 7, 12, 14, 20), requests: 72 },
    { id: "14:30", time: Date.UTC(2026, 7, 12, 14, 30), requests: 49 },
    { id: "14:40", time: Date.UTC(2026, 7, 12, 14, 40), requests: 86 },
  ].slice(0, count[step]),
  x: { field: "time", scale: "temporal" },
  y: { field: "requests", unit: "건", domain: { kind: "numeric", minimum: 0, maximum: 100 } },
} as const));
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '추가된 요청 관측' }" :series :animate="{ update: true }" />
</template>
