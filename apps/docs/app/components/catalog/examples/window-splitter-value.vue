<script setup lang="ts">
import { GripVertical } from '@lucide/vue'
import { ref } from 'vue'

const position = ref('40')
</script>

<template>
  <UIWindowSplitter class="split-preview" :min="28" :max="66" v-model="position" label="두 패널의 너비 조정">
    <UIWindowSplitterPane side="before" class="split-pane">
      <WireframePlaceholder block size="lg" />
    </UIWindowSplitterPane>
    <UIWindowSplitterHandle>
      <span class="split-handle" aria-hidden="true"><GripVertical /></span>
    </UIWindowSplitterHandle>
    <UIWindowSplitterPane side="after" class="split-pane">
      <WireframePlaceholder block size="lg" />
    </UIWindowSplitterPane>
  </UIWindowSplitter>
</template>

<style scoped>
.split-preview {
  block-size: 12rem;
}

.split-pane {
  padding: var(--opus-space-md) calc(var(--opus-space-md) + var(--opus-space-sm));
}

.split-handle {
  display: grid;
  place-items: center;
  inline-size: 1rem;
  block-size: 1.5rem;
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-surface);
  color: var(--opus-color-text-muted);
}
</style>
