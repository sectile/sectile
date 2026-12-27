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
    <UIScrollArea class="opus-workspace-inspector__scroll" :label="title" :framed="false" fade>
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
  font-weight: var(--opus-font-weight-semibold);
  overflow-wrap: anywhere;
}

.opus-workspace-inspector__scroll { flex: 1 1 auto; }

.opus-workspace-inspector__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-lg);
  padding: var(--opus-space-sm) var(--opus-space-md) var(--opus-space-md);
  /* The room for the scrollbar is a part of the inset, so the fields end where the header above them ends. */
  padding-inline-end: max(0px, calc(var(--opus-space-md) - var(--opus-scroll-gutter)));
}
</style>
