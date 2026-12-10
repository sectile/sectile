<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-table-selection.vue";

const selectedCount = ref(0);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected-count="selectedCount" />
    <template #footer>
      <output aria-live="polite">{{ selectedCount }}개 선택</output>
    </template>
  </PlaygroundExample>
</template>
