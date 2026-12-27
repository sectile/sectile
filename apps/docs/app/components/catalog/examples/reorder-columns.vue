<script setup lang="ts">
import { GripVertical } from '@lucide/vue'
import { ref } from 'vue'

const columns = ['할 일', '진행 중', '완료']
const selected = ref<readonly string[]>([])
const nodes = ref<readonly { id: string; parentID: string | null }[]>([
  ...columns.map((id) => ({ id, parentID: null })),
  { id: '배포 공지 작성', parentID: '할 일' },
  { id: '도움말 업데이트', parentID: '할 일' },
  { id: '결제 흐름 점검', parentID: '진행 중' },
])
</script>

<template>
  <UITreeReorder
    v-model:nodes="nodes"
    v-model:selected="selected"
    selection-mode="multiple"
    handle-only
    layout="columns"
    label="배포 준비 보드"
    v-slot="{ getChildren, interaction, getPreviewState }"
  >
    <div role="presentation" class="reorder-board">
      <UITreeReorderDropTarget v-for="column in columns" :key="column" :parentID="column" :label="column" role="listitem" class="reorder-board__lane">
        <header class="reorder-board__heading">
          <strong>{{ column }}</strong>
          <span class="reorder-board__count">{{ getChildren(column).length }}건</span>
        </header>
        <UIReorderGroup :parentID="column" :role="getChildren(column).length ? 'list' : undefined" framed :interaction="interaction" :get-preview-state="getPreviewState">
          <UITreeReorderItem v-for="id in getChildren(column)" :key="id" :value="id" v-slot="item">
            <UITreeReorderHandle :label="`${id} 이동`"><GripVertical aria-hidden="true" /></UITreeReorderHandle>
            <UICheckbox
              size="sm"
              :label="id"
              :model-value="item.selected"
              :disabled="!item.selectable"
              @update:model-value="item.toggleSelected"
            />
          </UITreeReorderItem>
          <template #preview-handle><GripVertical aria-hidden="true" /></template>
          <template #preview="{ id }">
            <UICheckbox size="sm" :label="id" :model-value="selected.includes(id)" />
          </template>
        </UIReorderGroup>
        <p v-if="!getChildren(column).length" class="reorder-board__hint">카드를 여기에 놓으세요.</p>
      </UITreeReorderDropTarget>
    </div>
    <UIReorderFeedback :interaction="interaction">
      <template #lift-handle><GripVertical aria-hidden="true" /></template>
      <template #lift="{ id }">
        <UICheckbox size="sm" :label="id" :model-value="selected.includes(id)" />
      </template>
    </UIReorderFeedback>
  </UITreeReorder>
</template>

<style scoped>
.reorder-board {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr));
  align-items: start;
  gap: var(--opus-space-md);
}

.reorder-board__lane {
  min-inline-size: 0;
}

.reorder-board__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-xs);
  padding: 0 var(--opus-space-xs);
  margin-block-end: var(--opus-space-sm);
  font-size: var(--opus-font-size-body-sm);
}

.reorder-board__count {
  padding: var(--opus-space-xs) var(--opus-space-sm);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-surface-muted);
  color: var(--opus-color-text-muted);
  font-variant-numeric: tabular-nums;
}

.reorder-board__count[data-full] {
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent-ink);
}

.reorder-board__hint {
  margin: var(--opus-space-xs) 0 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
  text-align: center;
}
</style>
