<script setup lang="ts">
import { ref } from "vue";
import Example from "./sources/date-time-range-field.vue";

const readonly = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="readonly" variant="outline" size="sm" label="읽기 전용" />
    </template>
    <Example :readonly />
  </PlaygroundExample>
</template>
