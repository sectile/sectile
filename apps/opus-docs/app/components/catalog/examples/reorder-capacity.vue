<script setup lang="ts">
import { ref, useTemplateRef } from "vue";

const lanes = ["대기", "검토 중"];
const limit = 2;
const capacity = (parentID: string | null) => parentID === "검토 중" ? limit : undefined;
const reorder = useTemplateRef("reorder");
const nodes = ref<readonly { id: string; parentID: string | null }[]>([
  ...lanes.map((id) => ({ id, parentID: null })),
  { id: "공지 초안", parentID: "대기" },
  { id: "주간 보고", parentID: "검토 중" },
  { id: "업데이트 안내", parentID: "검토 중" },
]);
</script>

<template>
  <UITreeReorder
    ref="reorder" v-model:nodes="nodes" :capacity="capacity" layout="columns"
    label="정원이 있는 검토 보드" keyboard-mode="preview"
    v-slot="{ getChildren, interaction, getPreviewState }"
  >
    <div class="reorder-board" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr))">
      <UITreeReorderDropTarget v-for="lane in lanes" :key="lane" :parentID="lane" :label="lane" class="reorder-board__lane">
        <header class="reorder-board__heading">
          <strong>{{ lane }}</strong>
          <span v-if="lane === '검토 중'" class="reorder-board__count" :data-full="getChildren(lane).length === limit || undefined">
            {{ getChildren(lane).length }} / {{ limit }}건
          </span>
          <span v-else class="reorder-board__count">{{ getChildren(lane).length }}건</span>
        </header>
        <UIReorderGroup class="reorder-board__cards" :parent-id="lane" framed :interaction="interaction" :get-preview-state="getPreviewState">
          <UITreeReorderItem v-for="id in getChildren(lane)" :key="id" :value="id">
            {{ id }}
          </UITreeReorderItem>
        </UIReorderGroup>
      </UITreeReorderDropTarget>
    </div>
    <UIReorderFeedback :interaction="interaction" :focus="reorder?.focus" />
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
