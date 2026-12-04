<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/chart-bar-categories.vue";

const monthCount = ref(4);
const includeJuly = ref(true);
const includeSeptember = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="includeJuly" label="7월 포함" size="sm" variant="outline" />
      <UISwitch v-model="includeSeptember" label="9월 포함" size="sm" variant="outline" />
    </template>
    <Example v-model:month-count="monthCount" :include-july="includeJuly" :include-september="includeSeptember" />
    <template #footer><output>표시 중인 월 {{ monthCount }}개</output></template>
  </PlaygroundExample>
</template>
