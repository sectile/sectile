<script setup lang="ts">
import { defineComponentHandlers, OverflowText } from "@connextable/ui";
import { Folder } from "@lucide/vue";
import { computed, ref, type Component } from "vue";
import { codeLanguages } from "~/data/code-languages";
import type { ExampleSourceFile } from "~/utils/example-source-file";
import PlaygroundCodeBlock from "./PlaygroundCodeBlock.vue";

const { files } = defineProps<{ files: readonly ExampleSourceFile[] }>();
const selectedPath = ref<string>();
const filesByPath = computed(() => new Map(files.map(file => [file.path, file])));
const selectedFile = computed(() => filesByPath.value.get(selectedPath.value ?? "") ?? files[0]);
const tree = computed(() => {
  const nodes = new Map<string, { id: string; parentID: string | null; label: string; icon: Component }>();
  const folders = new Set<string>();
  for (const { path, language } of files) {
    const segments = path.split("/");
    let parentID: string | null = null;
    for (const [index, label] of segments.entries()) {
      const id: string = parentID ? `${parentID}/${label}` : label;
      const isFolder = index < segments.length - 1;
      if (isFolder) folders.add(id);
      if (!nodes.has(id)) nodes.set(id, { id, parentID, label, icon: isFolder ? Folder : codeLanguages[language].icon });
      parentID = id;
    }
  }
  return { nodes: [...nodes.values()], folders: [...folders] };
});

const fileSelectionHandlers = defineComponentHandlers("TreeView", {
  "onUpdate:modelValue"([path]: readonly string[]) {
    if (path && filesByPath.value.has(path)) selectedPath.value = path;
  },
});
</script>

<template>
  <div v-if="selectedFile" class="playground-source-files">
    <UITreeView
      class="playground-source-files__tree"
      label="예제 파일"
      selection-mode="single"
      :nodes="tree.nodes"
      :default-expanded-values="tree.folders"
      :model-value="[selectedFile.path]"
      v-bind="fileSelectionHandlers"
    >
      <template #item="{ id, label }">
        <OverflowText
          class="playground-source-files__label"
          :text="label"
          :preserve-extension="filesByPath.has(id)"
          trigger="parent"
        />
      </template>
    </UITreeView>
    <PlaygroundCodeBlock
      :filename="selectedFile.path"
      :prepared="selectedFile"
      gutter
      resizable
    />
  </div>
</template>

<style scoped>
.playground-source-files {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-inline-size: 0;
}

.playground-source-files__tree {
  inline-size: 100%;
  max-block-size: 16rem;
  align-content: start;
  overflow: auto;
  border: 0;
  border-block-end: 1px solid var(--ui-color-divider);
  border-radius: 0;
}

.playground-source-files__label {
  font-family: var(--ui-font-mono);
  font-size: var(--ui-font-size-metadata);
  user-select: none;
}

@container playground-example (inline-size >= 34rem) {
  .playground-source-files { grid-template-columns: 13rem minmax(0, 1fr); }

  .playground-source-files__tree {
    min-block-size: 0;
    max-block-size: none;
    contain: size;
    border-block-end: 0;
    border-inline-end: 1px solid var(--ui-color-divider);
  }
}
</style>
