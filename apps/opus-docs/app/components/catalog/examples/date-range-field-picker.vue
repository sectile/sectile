<script setup lang="ts">
import { ref } from "vue";

const picker = ref(true);
const period = ref({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="picker" size="sm" variant="outline" label="달력 선택" />
    </template>
    <UIDateRangeField v-model="period" :picker="picker" />
  </PlaygroundExample>
</template>
