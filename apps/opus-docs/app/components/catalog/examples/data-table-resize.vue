<script setup lang="ts">
import { ref } from "vue";
import Example, { initialFilenameWidth } from "../sources/data-table-resize.vue";

const filenameWidth = ref(initialFilenameWidth);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:filename-width="filenameWidth" />
    <template #footer>
      <output>파일명 열 너비 {{ filenameWidth }}px</output>
    </template>
  </PlaygroundExample>
</template>
