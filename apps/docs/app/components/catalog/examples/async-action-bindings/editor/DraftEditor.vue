<script setup lang="ts">
import { TextField, useShortcuts, type ActionBinding } from '@sectile/opus'
import { useTemplateRef } from 'vue'

const { draft, save } = defineProps<{
  draft: { title: string }
  save: ActionBinding
}>()

const editor = useTemplateRef<HTMLDivElement>('editor')
useShortcuts({ 'Mod+Code:KeyS': { allowInEditable: true, handler: () => save.invoke() } }, { target: editor })
</script>

<template>
  <div ref="editor" class="draft-editor">
    <label class="draft-editor__field">
      <span>공지 제목</span>
      <TextField v-model="draft.title" aria-keyshortcuts="Control+S Meta+S" />
    </label>
    <span class="draft-editor__hint">편집 중 <kbd>Ctrl+S</kbd> 또는 <kbd>⌘+S</kbd>로 저장</span>
  </div>
</template>

<style scoped>
.draft-editor,
.draft-editor__field {
  display: grid;
  gap: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}

.draft-editor__hint {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}
</style>
