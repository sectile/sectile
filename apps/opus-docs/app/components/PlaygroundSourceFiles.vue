<script setup lang="ts">
import { OverflowText } from "@connextable/ui";
import { FileCode, Folder } from "@lucide/vue";
import { computed, ref } from "vue";
import type { ExampleSourceFile } from "~/utils/example-source-file";
import type { PlaygroundCodeHighlight } from "~/utils/playground-code-highlight";
import PlaygroundCodeBlock from "./PlaygroundCodeBlock.vue";

const { files, prepared } = defineProps<{ files: readonly ExampleSourceFile[]; prepared?: PlaygroundCodeHighlight }>();
const selectedPath = ref<string>();
const filesByPath = computed(() => new Map(files.map(file => [file.path, file])));
const selectedFile = computed(() => filesByPath.value.get(selectedPath.value ?? "") ?? files[0]);
const tree = computed(() => {
  const nodes = new Map<string, { id: string; parentID: string | null; label: string; icon: typeof FileCode }>();
  const folders = new Set<string>();
  for (const { path } of files) {
    const segments = path.split("/");
    let parentID: string | null = null;
    for (const [index, label] of segments.entries()) {
      const id: string = parentID ? `${parentID}/${label}` : label;
      const isFolder = index < segments.length - 1;
      if (isFolder) folders.add(id);
      if (!nodes.has(id)) nodes.set(id, { id, parentID, label, icon: isFolder ? Folder : FileCode });
      parentID = id;
    }
  }
  return { nodes: [...nodes.values()], folders: [...folders] };
});

function selectFile([path]: readonly string[]) {
  if (path && filesByPath.value.has(path)) selectedPath.value = path;
}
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
      @update:model-value="selectFile"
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
      :key="selectedFile.path"
      :filename="selectedFile.path"
      :code="selectedFile.code"
      :language="selectedFile.language"
      :prepared="prepared"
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
