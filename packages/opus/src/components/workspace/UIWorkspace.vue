<script setup lang="ts">
import type { VNodeChild } from 'vue'
import { defineRecipe } from '../shared/recipe-variants'

defineProps<{
  label: string
  toolsLabel?: string
  inspectorLabel?: string
  floatingControls?: boolean
}>()

defineSlots<{
  header?(): VNodeChild
  tools?(): VNodeChild
  default(): VNodeChild
  inspector?(): VNodeChild
  status?(): VNodeChild
}>()

const workspaceRecipe = defineRecipe({
  slots: { root: { class: 'ui-workspace' }, body: { class: 'ui-workspace__body' } },
  variants: {
    tools: { visible: { body: { 'data-tools': 'visible' } } },
    inspector: { visible: { body: { 'data-inspector': 'visible' } } },
    controls: { floating: { root: { 'data-floating-controls': '' } } },
  },
})
</script>

<template>
  <div v-bind="workspaceRecipe({ controls: floatingControls ? 'floating' : undefined }).root">
    <header v-if="$slots['header']" class="ui-workspace__header"><slot name="header" /></header>
    <div v-bind="workspaceRecipe({ tools: $slots['tools'] ? 'visible' : undefined, inspector: $slots['inspector'] ? 'visible' : undefined }).body">
      <div v-if="$slots['tools']" class="ui-workspace__tools" :role="toolsLabel ? 'group' : undefined" :aria-label="toolsLabel">
        <slot name="tools" />
      </div>
      <div class="ui-workspace__stage" role="region" :aria-label="label" tabindex="0">
        <slot />
      </div>
      <aside v-if="$slots['inspector']" class="ui-workspace__inspector" :aria-label="inspectorLabel">
        <slot name="inspector" />
      </aside>
    </div>
    <footer v-if="$slots['status']" class="ui-workspace__status"><slot name="status" /></footer>
  </div>
</template>

<style scoped>
.ui-workspace {
  container: ui-workspace / inline-size;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  box-sizing: border-box;
  min-inline-size: 0;
  block-size: var(--ui-workspace-height, 100dvh);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
}

.ui-workspace__header { grid-row: 1; border-block-end: 1px solid var(--ui-color-divider); }
.ui-workspace__status { grid-row: 3; border-block-start: 1px solid var(--ui-color-divider); }

.ui-workspace__header,
.ui-workspace__status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  min-inline-size: 0;
  padding: var(--ui-space-sm) var(--ui-space-md);
}

.ui-workspace__status {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

.ui-workspace__status:has(> .ui-status-bar:only-child) { padding: 0; }
.ui-workspace__status > :deep(.ui-status-bar) { border-block-start: 0; }
.ui-workspace__header:has(> .ui-workspace-header:only-child) { padding: 0; }

.ui-workspace__body {
  display: grid;
  grid-row: 2;
  grid-template-columns: var(--ui-workspace-tools-column, 0px) minmax(0, 1fr) var(--ui-workspace-inspector-column, 0px);
  min-inline-size: 0;
  min-block-size: 0;
}

.ui-workspace__body[data-tools] { --ui-workspace-tools-column: max-content; }
.ui-workspace__body[data-inspector] { --ui-workspace-inspector-column: var(--ui-workspace-inspector-width, min(17rem, 36cqi)); }

.ui-workspace__tools,
.ui-workspace__stage,
.ui-workspace__inspector {
  min-inline-size: 0;
  min-block-size: 0;
  overflow: auto;
}

.ui-workspace__inspector:has(> .ui-workspace-inspector:only-child) { padding: 0; }

.ui-workspace__tools {
  --ui-workspace-tool-horizontal: 0;

  display: flex;
  grid-column: 1;
  flex-direction: column;
  align-items: center;
  gap: var(--ui-space-xs);
  padding: var(--ui-space-sm);
  border-inline-end: 1px solid var(--ui-color-divider);
}

.ui-workspace__stage {
  grid-column: 2;
  background: var(--ui-workspace-stage-background, var(--ui-color-surface-muted));
  overscroll-behavior: contain;
}

.ui-workspace[data-floating-controls] {
  > .ui-workspace__body > .ui-workspace__tools,
  > .ui-workspace__status {
    box-sizing: border-box;
    max-inline-size: calc(100% - 2 * var(--ui-space-md));
    margin: var(--ui-space-md);
    border: var(--ui-frame-border-width) solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface-floating);
    backdrop-filter: var(--ui-floating-surface-filter);
    box-shadow: var(--ui-shadow-elevated);
  }

  > .ui-workspace__body > .ui-workspace__tools {
    align-self: start;
    max-block-size: calc(100% - 2 * var(--ui-space-md));
  }

  > .ui-workspace__status {
    justify-self: end;
  }
}

.ui-workspace__stage:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: calc(-1 * var(--ui-focus-ring-width));
}

.ui-workspace__inspector {
  grid-column: 3;
  padding: var(--ui-space-md);
  border-inline-start: 1px solid var(--ui-color-divider);
  overscroll-behavior: contain;
}

@container ui-workspace (inline-size <= 39rem) {
  .ui-workspace__body {
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: max-content;
    align-content: start;
    overflow: auto;
  }

  .ui-workspace__tools,
  .ui-workspace__stage,
  .ui-workspace__inspector { grid-column: 1; }

  .ui-workspace__stage,
  .ui-workspace__inspector { overscroll-behavior-block: auto; }

  .ui-workspace__tools {
    --ui-workspace-tool-horizontal: 1;

    flex-direction: row;
    flex-wrap: wrap;
    border-inline-end: 0;
    border-block-end: 1px solid var(--ui-color-divider);
  }

  .ui-workspace__stage { block-size: var(--ui-workspace-mobile-stage-height, 16rem); }

  .ui-workspace__inspector {
    border-inline-start: 0;
    border-block-start: 1px solid var(--ui-color-divider);
  }
}
</style>
