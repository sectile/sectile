<script setup lang="ts">
import type { VNodeChild } from 'vue'
import UIScrollArea from '../scroll/UIScrollArea.vue'

defineProps<{ title: string }>()
defineSlots<{ header?(): VNodeChild; default(): VNodeChild }>()
</script>

<template>
  <div class="opus-workspace-inspector">
    <header class="opus-workspace-inspector__header">
      <h2>{{ title }}</h2>
      <slot name="header" />
    </header>
    <UIScrollArea class="opus-workspace-inspector__scroll" :label="title" fade>
      <div class="opus-workspace-inspector__body"><slot /></div>
    </UIScrollArea>
  </div>
</template>

<style scoped>
.opus-workspace-inspector {
  display: flex;
  flex-direction: column;
  block-size: 100%;
  min-inline-size: 0;
}

.opus-workspace-inspector__header {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-xs);
  padding: var(--opus-space-md) var(--opus-space-md) var(--opus-space-sm);
}

.opus-workspace-inspector__header h2 {
  margin: 0;
  font-size: var(--opus-font-size-body);
  font-weight: var(--opus-font-weight-bold);
  overflow-wrap: anywhere;
}

.opus-workspace-inspector__scroll {
  --opus-scroll-area-max-height: none;
  --opus-scroll-area-border: 0;
  --opus-scroll-area-radius: 0;
  --opus-scroll-area-background: transparent;

  flex: 1 1 auto;
}

.opus-workspace-inspector__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-lg);
  padding: var(--opus-space-sm) var(--opus-space-md) var(--opus-space-md);
}
</style>
