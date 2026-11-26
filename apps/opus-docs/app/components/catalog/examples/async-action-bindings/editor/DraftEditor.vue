<script setup lang="ts">
import { Input, useShortcuts, type ActionBinding } from "@connextable/ui";
import { useTemplateRef } from "vue";

const { draft, save } = defineProps<{
  draft: { title: string };
  save: ActionBinding;
}>();

const editor = useTemplateRef<HTMLDivElement>("editor");
useShortcuts({ "Mod+S": { allowInEditable: true, handler: () => save.invoke() } }, { target: editor });
</script>

<template>
  <div ref="editor" class="draft-editor">
    <label class="draft-editor__field">
      <span>공지 제목</span>
      <Input v-model="draft.title" aria-keyshortcuts="Control+S Meta+S" />
    </label>
    <span class="draft-editor__hint">편집 중 <kbd>Ctrl</kbd> 또는 <kbd>⌘</kbd>와 <kbd>S</kbd>를 함께 눌러 저장</span>
  </div>
</template>

<style scoped>
.draft-editor,
.draft-editor__field {
  display: grid;
  gap: var(--ui-space-xs);
  font-size: var(--ui-font-size-body-sm);
}

.draft-editor__hint {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}
</style>
