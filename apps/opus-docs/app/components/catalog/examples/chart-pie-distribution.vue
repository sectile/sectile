<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { periods, count } from "../sources/chart-pie-distribution.vue";

const month = ref(0);
const period = computed(() => periods[month.value]!);
const total = computed(() => period.value.counts.reduce((sum, count) => sum + count, 0));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="month === 0" @click="month--">이전 달</UIButton>
      <UIButton size="sm" variant="outline" :disabled="month === periods.length - 1" @click="month++">다음 달</UIButton>
    </template>
    <Example :month />
    <template #footer>
      <output>{{ period.name }} 방문 {{ count.format(total) }}건</output>
    </template>
  </PlaygroundExample>
</template>
