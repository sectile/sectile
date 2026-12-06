<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/chart-colors.vue";

const custom = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="custom" label="맞춤 색" size="sm" />
    </template>
    <Example :custom />
  </PlaygroundExample>
</template>
