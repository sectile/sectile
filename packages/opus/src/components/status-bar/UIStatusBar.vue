<script setup lang="ts">
import type { VNodeChild } from 'vue'

defineSlots<{
  leading?(): VNodeChild
  trailing?(): VNodeChild
}>()
</script>

<template>
  <div class="opus-status-bar">
    <div v-if="$slots['leading']" class="opus-status-bar__leading"><slot name="leading" /></div>
    <div v-if="$slots['trailing']" class="opus-status-bar__trailing"><slot name="trailing" /></div>
  </div>
</template>

<style scoped>
.opus-status-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-2xs) var(--opus-space-sm);
  box-sizing: border-box;
  inline-size: 100%;
  min-inline-size: 0;
  min-block-size: calc(var(--opus-control-height-xs) + 2 * var(--opus-space-2xs) + 1px);
  padding: var(--opus-space-2xs) var(--opus-space-sm);
  border-block-start: 1px solid var(--opus-color-divider);
  background: inherit;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  font-variant-numeric: tabular-nums;
}

.opus-status-bar__leading,
.opus-status-bar__trailing {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-2xs) var(--opus-space-sm);
  min-inline-size: 0;
  max-inline-size: 100%;
}

.opus-status-bar__leading { flex: 1 1 6rem; }
.opus-status-bar__trailing { justify-content: flex-end; margin-inline-start: auto; }
</style>
