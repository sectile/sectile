<script setup lang="ts">
import type { VNodeChild } from 'vue'

defineProps<{ label?: string }>()
defineSlots<{ toolbar?(): VNodeChild; default(): VNodeChild }>()
</script>

<template>
  <div class="ui-workspace-stage">
    <div v-if="$slots['toolbar']" class="ui-workspace-stage__toolbar"><slot name="toolbar" /></div>
    <div class="ui-workspace-stage__body ui-scrollbar" :role="label ? 'region' : undefined"
      :aria-label="label" :tabindex="label ? 0 : undefined">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.ui-workspace-stage {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  block-size: 100%;
  min-inline-size: 0;
  min-block-size: 0;
}

.ui-workspace-stage__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-xs) var(--ui-space-sm);
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border-block-end: 1px solid var(--ui-color-divider);
  background: var(--ui-color-surface);
}

.ui-workspace-stage__body {
  grid-row: 2;
  min-inline-size: 0;
  min-block-size: 0;
  overflow: auto;
}

.ui-workspace-stage__body:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: calc(-1 * var(--ui-focus-ring-width));
}
</style>
