<script setup lang="ts">
import { computed, useTemplateRef, type VNodeChild } from 'vue'
import { useScrollGutter } from '../scroll/scroll-gutter'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'

const panelRecipe = defineRecipe({
  slots: {
    root: { class: 'opus-dashboard-panel' },
    header: { class: 'opus-dashboard-panel__header' },
    footer: { class: 'opus-dashboard-panel__footer' },
  },
  variants: {
    surface: attributeVariants('root', ['data-variant'], ['plain', 'outline', 'subtle']),
    header: { sticky: { header: { 'data-sticky': 'true' } } },
    footer: { floating: { footer: { 'data-floating': '' } } },
    scrolling: { body: { root: { 'data-scroll': 'body' } } },
  },
  defaults: { surface: 'plain' },
})
const props = withDefaults(
  defineProps<{
    as?: 'div' | 'main' | 'section' | 'article' | 'aside'
    variant?: 'plain' | 'outline' | 'subtle'
    stickyHeader?: boolean
    floatingFooter?: boolean
    scrollLabel?: string
  }>(),
  { as: 'div', variant: 'plain' },
)
defineSlots<{
  header?(): VNodeChild
  toolbar?(): VNodeChild
  sidebar?(): VNodeChild
  default?(): VNodeChild
  footer?(): VNodeChild
}>()
const styles = computed(() => panelRecipe({
  surface: props.variant,
  header: props.stickyHeader ? 'sticky' : undefined,
  footer: props.floatingFooter ? 'floating' : undefined,
  scrolling: props.scrollLabel ? 'body' : undefined,
}))
const body = useTemplateRef<HTMLElement>('body')
const gutter = useScrollGutter(() => props.scrollLabel ? body.value : null)
</script>

<template>
  <component :is="as" v-bind="styles.root" :data-sidebar="$slots['sidebar'] ? '' : undefined">
    <header v-if="$slots['header'] || $slots['toolbar']" v-bind="styles.header">
      <slot name="header" />
      <slot name="toolbar" />
    </header>
    <div v-if="$slots['sidebar']" class="opus-dashboard-panel__sidebar">
      <slot name="sidebar" />
    </div>
    <div ref="body" class="opus-dashboard-panel__body" :class="{ 'opus-scrollbar': scrollLabel }" :style="scrollLabel ? gutter : undefined"
      :role="scrollLabel ? 'region' : undefined" :aria-label="scrollLabel" :tabindex="scrollLabel ? 0 : undefined">
      <slot />
    </div>
    <footer v-if="$slots['footer']" v-bind="styles.footer">
      <slot name="footer" />
    </footer>
  </component>
</template>

<style scoped>
.opus-dashboard-panel {
  --opus-dashboard-panel-surface: var(--opus-color-surface);

  min-inline-size: 0;
  background: var(--opus-dashboard-panel-background, var(--opus-dashboard-panel-surface));
}

.opus-dashboard-panel[data-variant="outline"] {
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-panel-radius);
}

.opus-dashboard-panel[data-variant="subtle"] {
  /* A header that stays at the top covers what scrolls below it, so the sunken ground has an opaque one under it. */
  --opus-dashboard-panel-surface: linear-gradient(var(--opus-color-surface-muted) 0 0) var(--opus-color-surface);

  border-radius: var(--opus-panel-radius);
}

.opus-dashboard-panel[data-scroll="body"] {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  block-size: var(--opus-dashboard-panel-height, var(--opus-dashboard-available-height, 100dvh));

  > :is(.opus-dashboard-panel__header, .opus-dashboard-panel__footer) { flex: none; }

  > .opus-dashboard-panel__body {
    flex: 1 1 auto;
    min-block-size: 0;
    overflow: auto;
    scrollbar-gutter: stable;
    /* The room for the scrollbar is a part of the inset, so both sides look the same. */
    padding-inline-end: max(0px, calc(var(--opus-dashboard-panel-padding, var(--opus-panel-padding)) - var(--opus-scroll-gutter)));
  }

  > .opus-dashboard-panel__body:focus-visible {
    outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
    outline-offset: calc(-1 * var(--opus-focus-ring-width));
  }
}

.opus-dashboard-panel[data-sidebar] {
  container: opus-dashboard-panel opus-dashboard / inline-size;
  display: grid;
  grid-template-columns: min(var(--opus-dashboard-panel-sidebar-width, 14rem), 34%) minmax(0, 1fr);
  grid-template-rows: auto auto minmax(0, 1fr) auto;

  > .opus-dashboard-panel__header { grid-area: 1 / 1 / 2 / -1; }
  > .opus-dashboard-panel__body { grid-area: 3 / 2 / 4 / 3; min-inline-size: 0; }
  > .opus-dashboard-panel__footer { grid-area: 4 / 1 / 5 / -1; }
}

.opus-dashboard-panel__sidebar {
  --opus-dashboard-sidebar-default-background: var(--opus-color-canvas);
  --opus-dashboard-sidebar-default-divider: var(--opus-color-divider);

  grid-area: 3 / 1 / 4 / 2;
  min-inline-size: 0;
  min-block-size: 0;
  background: var(--opus-dashboard-sidebar-background, var(--opus-dashboard-sidebar-default-background));
}

@container opus-dashboard-panel (inline-size <= 42rem) {
  .opus-dashboard-panel__sidebar { grid-area: 2 / 1 / 3 / -1; }
  .opus-dashboard-panel[data-sidebar] > .opus-dashboard-panel__body { grid-column: 1 / -1; }
}

.opus-dashboard-panel__header,
.opus-dashboard-panel__footer {
  border-color: var(--opus-color-divider);
  border-style: solid;
  border-width: 0;
}

.opus-dashboard-panel__header {
  border-block-end-width: 1px;
}

.opus-dashboard-panel__header[data-sticky] {
  position: sticky;
  z-index: 2;
  inset-block-start: var(--opus-dashboard-panel-sticky-offset, var(--opus-dashboard-frame-offset, 0px));
  background: var(--opus-dashboard-panel-header-background, var(--opus-dashboard-panel-background, var(--opus-dashboard-panel-surface)));
}

.opus-dashboard-panel__body,
.opus-dashboard-panel__footer {
  padding: var(--opus-dashboard-panel-padding, var(--opus-panel-padding));
}

.opus-dashboard-panel__footer {
  border-block-start-width: 1px;
}

.opus-dashboard-panel__footer[data-floating] {
  align-self: end;
  box-sizing: border-box;
  inline-size: fit-content;
  max-inline-size: calc(100% - 2 * var(--opus-space-md));
  margin: var(--opus-space-md);
  margin-inline-start: auto;
  padding: var(--opus-space-sm) var(--opus-space-md);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-panel-radius);
  background: var(--opus-color-surface-floating);
  backdrop-filter: var(--opus-floating-surface-filter);
  box-shadow: var(--opus-shadow-elevated);
}

/* Paper cannot scroll, so the whole body prints. */
@media print {
  .opus-dashboard-panel[data-scroll="body"] {
    block-size: auto;

    > .opus-dashboard-panel__body { overflow: visible; }
  }
}
</style>
