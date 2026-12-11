<script setup lang="ts">
const nodes = defineModel<readonly { id: string; parentID: string | null }[]>('nodes', { default: () => [
  { id: '디자인', parentID: null },
  { id: '공통 스타일', parentID: '디자인' },
  { id: '색상', parentID: '공통 스타일' },
  { id: '아이콘', parentID: '디자인' },
] })
</script>

<template>
  <div>
    <UITreeReorder v-model:nodes="nodes" label="디자인 파일 트리" keyboard-mode="preview"
      v-slot="{ nodes: currentNodes, interaction, getPreviewState }">
      <UIReorderGroup framed :tree-nodes="currentNodes" :interaction="interaction" :get-preview-state="getPreviewState">
        <template #default="{ items }">
          <UITreeReorderItem v-for="{ id, level } in items" :key="id" :value="id">
            <span data-opus-reorder-indent :style="{ '--opus-reorder-depth': level - 1 }">{{ id }}</span>
          </UITreeReorderItem>
        </template>
        <template #preview="{ id, level }">
          <span data-opus-reorder-indent :style="{ '--opus-reorder-depth': level - 1 }">{{ id }}</span>
        </template>
      </UIReorderGroup>
      <UIReorderFeedback :interaction="interaction" />
    </UITreeReorder>
  </div>
</template>
