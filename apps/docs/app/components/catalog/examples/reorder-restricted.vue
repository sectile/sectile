<script setup lang="ts">
import { FileText, Image as ImageIcon } from '@lucide/vue'
import { ref } from 'vue'

const columns = ['문서', '분류 전', '이미지']
const types: Readonly<Record<string, string>> = { '스타일 가이드': '문서', '표지 그림': '이미지', '미리보기': '이미지' }
const nodes = ref<readonly { id: string; parentID: string | null }[]>([
  ...columns.map((id) => ({ id, parentID: null })),
  { id: '스타일 가이드', parentID: '분류 전' },
  { id: '표지 그림', parentID: '분류 전' },
  { id: '미리보기', parentID: '이미지' },
])

const canMove = ({ id, parentID }: { id: string; parentID: string | null }) => parentID === '분류 전' || parentID === types[id]
</script>

<template>
  <UITreeReorder
    v-model:nodes="nodes"
    :can-move="canMove"
    layout="columns"
    label="유형별 파일 분류"
    keyboard-mode="preview"
    v-slot="{ getChildren, interaction, getPreviewState }"
  >
    <div role="presentation" class="reorder-board" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr))">
      <UITreeReorderDropTarget v-for="column in columns" :key="column" :parentID="column" :label="column" role="listitem" class="reorder-board__lane">
        <header class="reorder-board__heading">
          <strong>{{ column }}</strong>
          <span class="reorder-board__count">{{ getChildren(column).length }}건</span>
        </header>
        <UIReorderGroup :parent-id="column" :role="getChildren(column).length ? 'list' : undefined" framed :interaction="interaction" :get-preview-state="getPreviewState">
          <UITreeReorderItem v-for="id in getChildren(column)" :key="id" :value="id">
            <component :is="types[id] === '문서' ? FileText : ImageIcon" class="reorder-file-icon" aria-hidden="true" />
            {{ id }}
          </UITreeReorderItem>
          <template #preview="{ id }">
            <component :is="types[id] === '문서' ? FileText : ImageIcon" class="reorder-file-icon" aria-hidden="true" />
            {{ id }}
          </template>
        </UIReorderGroup>
        <p v-if="!getChildren(column).length" class="reorder-board__hint">카드를 여기에 놓으세요.</p>
      </UITreeReorderDropTarget>
    </div>
    <UIReorderFeedback :interaction="interaction">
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
  color: var(--opus-color-accent);
}

.reorder-board__hint {
  margin: var(--opus-space-xs) 0 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
  text-align: center;
}
</style>

<style scoped>
.reorder-file-icon {
  flex: none;
  inline-size: 1rem;
  block-size: 1rem;
  color: var(--opus-color-text-muted);
}
</style>
