<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/chart-axis-summary.vue";

const logarithmic = ref(false);
const summary = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="logarithmic" variant="outline" size="sm" label="로그 축" />
    </template>
    <Example v-model:summary="summary" :logarithmic />
    <template #footer><output>{{ summary }}</output></template>
  </PlaygroundExample>
</template>
