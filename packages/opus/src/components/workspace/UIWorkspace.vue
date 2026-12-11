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
  slots: { root: { class: 'opus-workspace' }, body: { class: 'opus-workspace__body' } },
  variants: {
    tools: { visible: { body: { 'data-tools': 'visible' } } },
    inspector: { visible: { body: { 'data-inspector': 'visible' } } },
    controls: { floating: { root: { 'data-floating-controls': '' } } },
  },
})
</script>

<template>
  <div v-bind="workspaceRecipe({ controls: floatingControls ? 'floating' : undefined }).root">
    <header v-if="$slots['header']" class="opus-workspace__header"><slot name="header" /></header>
    <div v-bind="workspaceRecipe({ tools: $slots['tools'] ? 'visible' : undefined, inspector: $slots['inspector'] ? 'visible' : undefined }).body">
      <div v-if="$slots['tools']" class="opus-workspace__tools" :role="toolsLabel ? 'group' : undefined" :aria-label="toolsLabel">
        <slot name="tools" />
      </div>
      <div class="opus-workspace__stage" role="region" :aria-label="label" tabindex="0">
        <slot />
      </div>
      <aside v-if="$slots['inspector']" class="opus-workspace__inspector" :aria-label="inspectorLabel">
        <slot name="inspector" />
      </aside>
    </div>
    <footer v-if="$slots['status']" class="opus-workspace__status"><slot name="status" /></footer>
  </div>
</template>

<style scoped>
.opus-workspace {
  container: opus-workspace / inline-size;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  box-sizing: border-box;
  min-inline-size: 0;
  block-size: var(--opus-workspace-height, 100dvh);
  background: var(--opus-color-surface);
  color: var(--opus-color-text);
}

.opus-workspace__header { grid-row: 1; border-block-end: 1px solid var(--opus-color-divider); }
.opus-workspace__status { grid-row: 3; border-block-start: 1px solid var(--opus-color-divider); }

.opus-workspace__header,
.opus-workspace__status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-md);
  min-inline-size: 0;
  padding: var(--opus-space-sm) var(--opus-space-md);
}

.opus-workspace__status {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.opus-workspace__status:has(> .opus-status-bar:only-child) { padding: 0; }
.opus-workspace__status > :deep(.opus-status-bar) { border-block-start: 0; }
.opus-workspace__header:has(> .opus-workspace-header:only-child) { padding: 0; }

.opus-workspace__body {
  display: grid;
  grid-row: 2;
  grid-template-columns: var(--opus-workspace-tools-column, 0px) minmax(0, 1fr) var(--opus-workspace-inspector-column, 0px);
  min-inline-size: 0;
  min-block-size: 0;
}

.opus-workspace__body[data-tools] { --opus-workspace-tools-column: max-content; }
.opus-workspace__body[data-inspector] { --opus-workspace-inspector-column: var(--opus-workspace-inspector-width, min(17rem, 36cqi)); }

.opus-workspace__tools,
.opus-workspace__stage,
.opus-workspace__inspector {
  min-inline-size: 0;
  min-block-size: 0;
  overflow: auto;
}

.opus-workspace__inspector:has(> .opus-workspace-inspector:only-child) { padding: 0; }

.opus-workspace__tools {
  --opus-workspace-tool-horizontal: 0;

  display: flex;
  grid-column: 1;
  flex-direction: column;
  align-items: center;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-sm);
  border-inline-end: 1px solid var(--opus-color-divider);
}

.opus-workspace__stage {
  grid-column: 2;
  background: var(--opus-workspace-stage-background, var(--opus-color-surface-muted));
  overscroll-behavior: contain;
}

.opus-workspace[data-floating-controls] {
  > .opus-workspace__body > .opus-workspace__tools,
  > .opus-workspace__status {
    box-sizing: border-box;
    max-inline-size: calc(100% - 2 * var(--opus-space-md));
    margin: var(--opus-space-md);
    border: var(--opus-frame-border-width) solid var(--opus-color-border);
    border-radius: var(--opus-radius-md);
    background: var(--opus-color-surface-floating);
    backdrop-filter: var(--opus-floating-surface-filter);
    box-shadow: var(--opus-shadow-elevated);
  }

  > .opus-workspace__body > .opus-workspace__tools {
    align-self: start;
    max-block-size: calc(100% - 2 * var(--opus-space-md));
  }

  > .opus-workspace__status {
    justify-self: end;
  }
}

.opus-workspace__stage:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: calc(-1 * var(--opus-focus-ring-width));
}

.opus-workspace__inspector {
  grid-column: 3;
  padding: var(--opus-space-md);
  border-inline-start: 1px solid var(--opus-color-divider);
  overscroll-behavior: contain;
}

@container opus-workspace (inline-size <= 39rem) {
  .opus-workspace__body {
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: max-content;
    align-content: start;
    overflow: auto;
  }

  .opus-workspace__tools,
  .opus-workspace__stage,
  .opus-workspace__inspector { grid-column: 1; }

  .opus-workspace__stage,
  .opus-workspace__inspector { overscroll-behavior-block: auto; }

  .opus-workspace__tools {
    --opus-workspace-tool-horizontal: 1;

    flex-direction: row;
    flex-wrap: wrap;
    border-inline-end: 0;
    border-block-end: 1px solid var(--opus-color-divider);
  }

  .opus-workspace__stage { block-size: var(--opus-workspace-mobile-stage-height, 16rem); }

  .opus-workspace__inspector {
    border-inline-start: 0;
    border-block-start: 1px solid var(--opus-color-divider);
  }
}
</style>
