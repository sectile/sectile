<script setup lang="ts">
import { ref } from "vue";
import Example, { lastDailyCount, weeklyTotal } from "../sources/chart-line-total.vue";

const cumulative = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="cumulative" label="누적 합계" size="sm" variant="outline" />
    </template>
    <Example :cumulative />
    <template #footer>
      <output>{{ cumulative ? `한 주 누적 ${weeklyTotal}건` : `일요일 ${lastDailyCount}건` }}</output>
    </template>
  </PlaygroundExample>
</template>
