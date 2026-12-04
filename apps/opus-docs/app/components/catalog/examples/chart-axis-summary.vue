<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/chart-axis-summary.vue";

const logarithmic = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="logarithmic" variant="outline" size="sm" label="로그 축" />
    </template>
    <Example v-model:logarithmic="logarithmic" />
  </PlaygroundExample>
</template>
