<script setup lang="ts">
import type { VNodeChild } from 'vue'

defineSlots<{
  leading?(): VNodeChild
  trailing?(): VNodeChild
}>()
</script>

<template>
  <div class="ui-status-bar">
    <div v-if="$slots['leading']" class="ui-status-bar__leading"><slot name="leading" /></div>
    <div v-if="$slots['trailing']" class="ui-status-bar__trailing"><slot name="trailing" /></div>
  </div>
</template>

<style scoped>
.ui-status-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-2xs) var(--ui-space-sm);
  box-sizing: border-box;
  inline-size: 100%;
  min-inline-size: 0;
  min-block-size: 2rem;
  padding: var(--ui-space-2xs) var(--ui-space-sm);
  border-block-start: 1px solid var(--ui-color-divider);
  background: inherit;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
  font-variant-numeric: tabular-nums;
}

.ui-status-bar__leading,
.ui-status-bar__trailing {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-2xs) var(--ui-space-sm);
  min-inline-size: 0;
  max-inline-size: 100%;
}

.ui-status-bar__leading { flex: 1 1 6rem; }
.ui-status-bar__trailing { justify-content: flex-end; margin-inline-start: auto; }
</style>
