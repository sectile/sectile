<script setup lang="ts">
import type { VNodeChild } from "vue"
import UIScrollArea from "../scroll/UIScrollArea.vue"

defineProps<{ title: string }>()
defineSlots<{ header?(): VNodeChild; default(): VNodeChild }>()
</script>

<template>
  <div class="ui-workspace-inspector">
    <header class="ui-workspace-inspector__header">
      <h2>{{ title }}</h2>
      <slot name="header" />
    </header>
    <UIScrollArea class="ui-workspace-inspector__scroll" :label="title" fade>
      <div class="ui-workspace-inspector__body"><slot /></div>
    </UIScrollArea>
  </div>
</template>

<style scoped>
.ui-workspace-inspector {
  display: flex;
  flex-direction: column;
  block-size: 100%;
  min-inline-size: 0;
}

.ui-workspace-inspector__header {
  display: grid;
  gap: var(--ui-space-xs);
  padding: var(--ui-space-md) var(--ui-space-md) var(--ui-space-sm);
}

.ui-workspace-inspector__header h2 {
  margin: 0;
  font-size: var(--ui-font-size-body);
  overflow-wrap: anywhere;
}

.ui-workspace-inspector__scroll {
  --ui-scroll-area-max-height: none;
  --ui-scroll-area-border: 0;
  --ui-scroll-area-radius: 0;
  --ui-scroll-area-background: transparent;

  flex: 1 1 auto;
}

.ui-workspace-inspector__body {
  display: grid;
  gap: var(--ui-space-lg);
  padding: var(--ui-space-sm) var(--ui-space-md) var(--ui-space-md);
}
</style>
