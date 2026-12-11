<script setup lang="ts">
import type { VNodeChild } from 'vue'

defineProps<{ label?: string }>()
defineSlots<{ toolbar?(): VNodeChild; default(): VNodeChild }>()
</script>

<template>
  <div class="opus-workspace-stage">
    <div v-if="$slots['toolbar']" class="opus-workspace-stage__toolbar"><slot name="toolbar" /></div>
    <div class="opus-workspace-stage__body opus-scrollbar" :role="label ? 'region' : undefined"
      :aria-label="label" :tabindex="label ? 0 : undefined">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.opus-workspace-stage {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  block-size: 100%;
  min-inline-size: 0;
  min-block-size: 0;
}

.opus-workspace-stage__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs) var(--opus-space-sm);
  padding: var(--opus-space-xs) var(--opus-space-sm);
  border-block-end: 1px solid var(--opus-color-divider);
  background: var(--opus-color-surface);
}

.opus-workspace-stage__body {
  grid-row: 2;
  min-inline-size: 0;
  min-block-size: 0;
  overflow: auto;
}

.opus-workspace-stage__body:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: calc(-1 * var(--opus-focus-ring-width));
}
</style>
