<script setup lang="ts">
import { GripVertical } from '@lucide/vue'
import { ref, useTemplateRef } from 'vue'

const stops = ref<readonly string[]>([
  '서울역', '시청 광장', '덕수궁', '광화문', '경복궁', '북촌 한옥마을', '창덕궁',
  '인사동', '종묘', '동대문', '낙산공원', '남산 전망대', '이태원', '국립중앙박물관',
])
const scroller = useTemplateRef<HTMLDivElement>('scroller')
</script>

<template>
  <UISequenceReorder
    v-model:items="stops"
    label="시티투어 정류장 순서"
    handle-only
    keyboard-mode="preview"
    v-slot="{ interaction, getPreviewState, refreshDropTarget }"
  >
    <div ref="scroller" class="stop-list">
      <UIReorderGroup as="ol" :interaction="interaction" :get-preview-state="getPreviewState">
        <UISequenceReorderItem v-for="stop in stops" :key="stop" :value="stop" as="li">
          <UISequenceReorderHandle :label="`${stop} 이동`"><GripVertical aria-hidden="true" /></UISequenceReorderHandle>
          {{ stop }}
        </UISequenceReorderItem>
        <template #preview-handle><GripVertical aria-hidden="true" /></template>
        <template #preview="{ id }">{{ id }}</template>
      </UIReorderGroup>
    </div>
    <UIReorderEdgeScroll :viewport="scroller" :interaction="interaction" :refresh-drop-target="refreshDropTarget" />
    <UIReorderFeedback :interaction="interaction">
      <template #lift-handle><GripVertical aria-hidden="true" /></template>
      <template #lift="{ id }">{{ id }}</template>
    </UIReorderFeedback>
  </UISequenceReorder>
</template>

<style scoped>
.stop-list {
  max-block-size: 18rem;
  padding: var(--opus-space-sm);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-panel-radius);
  overflow-y: auto;
  overscroll-behavior: contain;
}
</style>
