<script setup lang="ts">
import { ref } from "vue";
import { fileListFiles } from "~/data/file-list-files";
import FileListDynamicExample from "../sources/file-list-dynamic.vue";

const visibleCount = ref(1);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="visibleCount >= fileListFiles.length" @click="visibleCount += 1">파일 추가</UIButton>
      <UIButton size="sm" variant="outline" :disabled="visibleCount === 0" @click="visibleCount -= 1">마지막 파일 제거</UIButton>
    </template>
    <FileListDynamicExample :files="fileListFiles" :visible-count="visibleCount" />
    <template #footer>
      <output aria-live="polite">파일 {{ visibleCount }}개</output>
    </template>
  </PlaygroundExample>
</template>
