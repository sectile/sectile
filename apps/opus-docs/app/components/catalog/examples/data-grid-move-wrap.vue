<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/data-grid-move-wrap.vue";

const columnLabel = ref<string>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:column-label="columnLabel" />
    <template #footer>
      <output aria-live="polite">{{ columnLabel ? `현재 열 ${columnLabel}` : '셀을 선택해 탐색 시작' }}</output>
    </template>
  </PlaygroundExample>
</template>
