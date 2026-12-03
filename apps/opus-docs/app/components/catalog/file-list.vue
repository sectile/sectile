<script setup lang="ts">
import { ref } from "vue";
import { fileListFiles } from "~/data/file-list-files";
import FileListExample from "./sources/file-list.vue";

const layouts = [{ value: "list", label: "목록" }, { value: "grid", label: "갤러리" }];
const layout = ref<"list" | "grid">("list");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="보기">
        <UISelect :model-value="layout" :options="layouts" size="sm" :aria-labelledby="labelId"
          @update:model-value="layout = $event === 'grid' ? 'grid' : 'list'" />
      </PlaygroundExampleControl>
    </template>
    <FileListExample :items="fileListFiles" :layout="layout" />
  </PlaygroundExample>
</template>
