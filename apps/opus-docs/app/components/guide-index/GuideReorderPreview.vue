<script setup lang="ts">
import { ChevronDown, Folder, GripVertical, MoveDown } from "@lucide/vue";

defineProps<{ scene: string }>();
</script>

<template>
  <div class="guide-reorder-preview" :data-tree="scene === 'tree-reorder' || undefined">
    <div v-if="scene === 'tree-reorder'" class="guide-reorder-preview__row">
      <ChevronDown /><Folder /> 문서
    </div>
    <div class="guide-reorder-preview__row"><GripVertical /> 프로젝트 소개</div>
    <div class="guide-reorder-preview__gap" />
    <div class="guide-reorder-preview__row"><GripVertical /> 배포 일정</div>
    <div class="guide-reorder-preview__row guide-reorder-preview__row--lifted"><GripVertical /> 검토 메모 <MoveDown /></div>
  </div>
</template>

<style scoped>
.guide-reorder-preview {
  position: relative;
  display: grid;
  gap: var(--ui-space-xs);
  inline-size: min(100%, 18rem);
}

.guide-reorder-preview__row {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-sm);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
  font-size: var(--ui-font-size-body-sm);
}

.guide-reorder-preview__row > svg { inline-size: 1rem; block-size: 1rem; flex: none; }

.guide-reorder-preview[data-tree] > :not(:first-child) { margin-inline-start: var(--ui-space-lg); }

.guide-reorder-preview__gap {
  min-block-size: var(--ui-control-height-small);
  border: 1px dashed var(--ui-color-accent);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-accent-soft);
}

.guide-reorder-preview__row--lifted {
  position: absolute;
  inset-block-start: 48%;
  inset-inline: 14% -3%;
  border-color: var(--ui-color-accent);
  box-shadow: var(--ui-shadow-elevated);
  color: var(--ui-color-accent);
  rotate: -4deg;
}

.guide-reorder-preview__row--lifted > svg:last-child { margin-inline-start: auto; }
</style>
