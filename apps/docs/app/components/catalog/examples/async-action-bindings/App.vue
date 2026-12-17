<script setup lang="ts">
import { useActionBinding, useAsyncAction } from '@sectile/opus'
import { Check, Save } from '@lucide/vue'
import { computed, createApp, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, type App } from 'vue'
import DraftEditor from './editor/DraftEditor.vue'

// `saveTitle` is the app's save request; it stops when its signal aborts.
const { saveTitle } = defineProps<{ saveTitle: (title: string, options: { signal: AbortSignal }) => Promise<void> }>()

const savedTitle = ref('11월 배송 일정 안내')
const draft = reactive({ title: savedTitle.value })
const title = computed(() => draft.title.trim())
const changed = computed(() => title.value !== savedTitle.value)

const { state, run } = useAsyncAction(async (title: string, { signal }) => {
  await saveTitle(title, { signal })
  savedTitle.value = title
})
const pending = computed(() => state.value.status === 'pending')
const save = useActionBinding({
  pending,
  canInvoke: () => !pending.value && changed.value && title.value !== '',
  invoke: () => run(title.value),
})

const editorHost = useTemplateRef<HTMLDivElement>('editorHost')
let editorApp: App | undefined

onMounted(() => {
  if (!editorHost.value) return
  editorApp = createApp(DraftEditor, { draft, save })
  editorApp.mount(editorHost.value)
})

onBeforeUnmount(() => editorApp?.unmount())
</script>

<template>
  <div class="notice-draft">
    <div class="notice-draft__toolbar">
      <strong>공지사항 편집</strong>
      <div class="notice-draft__actions">
        <div role="status">
          <UIBadge v-if="pending" tone="accent">저장 중</UIBadge>
          <UIBadge v-else-if="!title" tone="warning" dot>제목 필요</UIBadge>
          <UIBadge v-else-if="changed" tone="warning" dot>미저장</UIBadge>
          <UIBadge v-else-if="state.status === 'succeeded'" tone="success" :icon="Check">저장됨</UIBadge>
          <UIBadge v-else>변경 없음</UIBadge>
        </div>
        <UIButton :action="save" :icon="Save" size="sm">임시저장</UIButton>
      </div>
    </div>
    <div ref="editorHost" class="notice-draft__editor" />
  </div>
</template>

<style scoped>
.notice-draft {
  inline-size: min(100%, 28rem);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface);
}

.notice-draft__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm);
  padding: var(--opus-space-sm) var(--opus-space-md);
  border-block-end: 1px solid var(--opus-color-divider);
}

.notice-draft__editor {
  padding: var(--opus-space-md);
}

.notice-draft__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
}
</style>
