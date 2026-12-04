<script setup lang="ts">
import { FileText, Image as ImageIcon } from "@lucide/vue";
import { ref, useTemplateRef } from "vue";

const columns = ["문서", "분류 전", "이미지"];
const reorder = useTemplateRef("reorder");
const types: Readonly<Record<string, string>> = { "스타일 가이드": "문서", "표지 그림": "이미지", "미리보기": "이미지" };
const nodes = ref<readonly { id: string; parentID: string | null }[]>([
  ...columns.map((id) => ({ id, parentID: null })),
  { id: "스타일 가이드", parentID: "분류 전" },
  { id: "표지 그림", parentID: "분류 전" },
  { id: "미리보기", parentID: "이미지" },
]);

const canMove = ({ id, parentID }: { id: string; parentID: string | null }) => parentID === "분류 전" || parentID === types[id];
</script>

<template>
  <UITreeReorder
    ref="reorder"
    v-model:nodes="nodes"
    :can-move="canMove"
    layout="columns"
    label="유형별 파일 분류"
    keyboard-mode="preview"
    v-slot="{ getChildren, interaction, getPreviewState }"
  >
    <div class="reorder-board" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr))">
      <UITreeReorderDropTarget v-for="column in columns" :key="column" :parentID="column" :label="column" class="reorder-board__lane">
        <header class="reorder-board__heading">
          <strong>{{ column }}</strong>
          <span class="reorder-board__count">{{ getChildren(column).length }}건</span>
        </header>
        <UIReorderGroup class="reorder-board__cards" :parent-id="column" framed :interaction="interaction" :get-preview-state="getPreviewState">
          <UITreeReorderItem v-for="id in getChildren(column)" :key="id" :value="id">
            <component :is="types[id] === '문서' ? FileText : ImageIcon" class="reorder-file-icon" aria-hidden="true" />
            {{ id }}
          </UITreeReorderItem>
          <template #preview="{ id }">
            <component :is="types[id] === '문서' ? FileText : ImageIcon" class="reorder-file-icon" aria-hidden="true" />
            {{ id }}
          </template>
        </UIReorderGroup>
      </UITreeReorderDropTarget>
    </div>
    <UIReorderFeedback :interaction="interaction" :focus="reorder?.focus">
      <template #lift="{ id }">
        <component :is="types[id] === '문서' ? FileText : ImageIcon" class="reorder-file-icon" aria-hidden="true" />
        {{ id }}
      </template>
    </UIReorderFeedback>
  </UITreeReorder>
</template>

<style scoped>
.reorder-board {
  align-items: start;
  gap: var(--ui-space-md);
}

.reorder-board__lane {
  min-inline-size: 0;
}

.reorder-board__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-xs);
  padding: 0 var(--ui-space-xs);
  margin-block-end: var(--ui-space-sm);
  font-size: var(--ui-font-size-body-sm);
}

.reorder-board__count {
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface-muted);
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}

.reorder-board__count[data-full] {
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
}

.reorder-board :deep(.reorder-board__cards:empty) {
  place-content: center;
  border-style: dashed;
}

.reorder-board :deep(.reorder-board__cards:empty)::after {
  padding: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  text-align: center;
  content: "카드를 여기에 놓으세요";
}
</style>

<style scoped>
.reorder-file-icon {
  flex: none;
  inline-size: 1rem;
  block-size: 1rem;
  color: var(--ui-color-text-muted);
}
</style>
