<script lang="ts">
const months = ["4월", "5월", "6월", "7월", "8월", "9월"];

export const counts = [142, 155, 182, 210, 195, 220];

export const revised = [142, 155, 196, 228, 267, 295];

export const targets = months.map((month, index) => ({ id: `target-${index}`, month, value: 160 + index * 22 }));
</script>

<script setup lang="ts">
import { computed } from "vue";

const { updated = false } = defineProps<{ updated?: boolean }>();

const orders = computed(() => months.map((month, index) => ({
  id: month,
  month,
  value: (updated ? revised : counts)[index]!,
  target: targets[index]!.value,
})));
const series = [{ field: "value", kind: "bar", label: "주문 실적" }, { field: "target", kind: "line", label: "목표" }] as const;
</script>

<template>
  <UIComboChart label="주문 실적 집계와 목표" :data="orders" :series :animate="{ update: true }"
    :x="{ field: 'month', ticks: months.length }" :y="{ label: '주문 수', unit: '건', ticks: 5, domain: { kind: 'numeric', minimum: 0, maximum: 320 } }" />
</template>
