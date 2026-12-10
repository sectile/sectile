<script setup lang="ts">
import { ref } from "vue";
import { fileListFiles } from "~/data/file-list-files";
import FileListActionsExample from "../sources/file-list-actions.vue";

const files = fileListFiles.slice(0, 2);
const selected = ref("");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <FileListActionsExample :items="files" @select="selected = $event.name" />
    <template #footer>
      <output aria-live="polite">{{ selected ? `선택한 파일 ${selected}` : "선택한 파일 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
