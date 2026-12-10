<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-table-density.vue";

const compact = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="compact" variant="outline" size="sm" label="촘촘한 행 간격" />
    </template>
    <Example v-model:compact="compact" />
  </PlaygroundExample>
</template>
