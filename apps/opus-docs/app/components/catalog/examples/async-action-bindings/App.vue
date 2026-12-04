<script setup lang="ts">
import { useActionBinding, useAsyncAction } from "@connextable/ui";
import { Check, Save } from "@lucide/vue";
import { computed, createApp, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, type App } from "vue";
import DraftEditor from "./editor/DraftEditor.vue";

const savedTitle = ref("11월 배송 일정 안내");
const draft = reactive({ title: savedTitle.value });
const title = computed(() => draft.title.trim());
const changed = computed(() => title.value !== savedTitle.value);

const { state, run } = useAsyncAction(async (title: string, { signal }) => {
  // 예제에서는 저장 요청을 흉내 내고 마지막으로 저장한 제목을 메모리에 보관합니다.
  await new Promise<void>(resolve => setTimeout(resolve, 900));
  signal.throwIfAborted();
  savedTitle.value = title;
});
const pending = computed(() => state.value.status === "pending");
const save = useActionBinding({
  pending,
  canInvoke: () => !pending.value && changed.value && title.value !== "",
  invoke: () => run(title.value),
});

const editorHost = useTemplateRef<HTMLDivElement>("editorHost");
let editorApp: App | undefined;

onMounted(() => {
  if (!editorHost.value) return;
  editorApp = createApp(DraftEditor, { draft, save });
  editorApp.mount(editorHost.value);
});

onBeforeUnmount(() => editorApp?.unmount());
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
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.notice-draft__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-sm) var(--ui-space-md);
  border-block-end: 1px solid var(--ui-color-divider);
}

.notice-draft__editor {
  padding: var(--ui-space-md);
}

.notice-draft__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-sm);
}
</style>
