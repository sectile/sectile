<script setup lang="ts">
import { computed, type VNodeChild } from "vue";
import { attributeVariants, defineRecipe } from "../shared/recipe-variants";

const panelRecipe = defineRecipe({
  slots: {
    root: { class: "ui-dashboard-panel" },
    header: { class: "ui-dashboard-panel__header" },
    footer: { class: "ui-dashboard-panel__footer" },
  },
  variants: {
    surface: attributeVariants("root", ["data-variant"], ["plain", "outlined", "subtle"]),
    header: { sticky: { header: { "data-sticky": "true" } } },
    footer: { floating: { footer: { "data-floating": "" } } },
    scrolling: { body: { root: { "data-scroll": "body" } } },
  },
  defaults: { surface: "plain" },
});
const props = withDefaults(
  defineProps<{
    as?: "div" | "main" | "section" | "article" | "aside";
    variant?: "plain" | "outlined" | "subtle";
    stickyHeader?: boolean;
    floatingFooter?: boolean;
    scrollLabel?: string;
  }>(),
  { as: "div", variant: "plain" },
);
defineSlots<{
  header?(): VNodeChild;
  toolbar?(): VNodeChild;
  sidebar?(): VNodeChild;
  default?(): VNodeChild;
  footer?(): VNodeChild;
}>();
const styles = computed(() => panelRecipe({
  surface: props.variant,
  header: props.stickyHeader ? "sticky" : undefined,
  footer: props.floatingFooter ? "floating" : undefined,
  scrolling: props.scrollLabel ? "body" : undefined,
}));
</script>

<template>
  <component :is="as" v-bind="styles.root">
    <header v-if="$slots.header || $slots.toolbar" v-bind="styles.header">
      <slot name="header" />
      <slot name="toolbar" />
    </header>
    <div v-if="$slots.sidebar" class="ui-dashboard-panel__sidebar">
      <slot name="sidebar" />
    </div>
    <div class="ui-dashboard-panel__body" :class="{ 'ui-scrollbar': scrollLabel }"
      :role="scrollLabel ? 'region' : undefined" :aria-label="scrollLabel" :tabindex="scrollLabel ? 0 : undefined">
      <slot />
    </div>
    <footer v-if="$slots.footer" v-bind="styles.footer">
      <slot name="footer" />
    </footer>
  </component>
</template>

<style scoped>
.ui-dashboard-panel {
  --ui-dashboard-panel-surface: var(--ui-color-surface);

  min-inline-size: 0;
  background: var(--ui-dashboard-panel-background, var(--ui-dashboard-panel-surface));
}

.ui-dashboard-panel[data-variant="outlined"] {
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-panel-radius);
}

.ui-dashboard-panel[data-variant="subtle"] {
  --ui-dashboard-panel-surface: var(--ui-color-surface-muted);

  border-radius: var(--ui-panel-radius);
}

.ui-dashboard-panel[data-scroll="body"] {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  block-size: var(--ui-dashboard-panel-height, var(--ui-dashboard-available-height, 100dvh));

  > :is(.ui-dashboard-panel__header, .ui-dashboard-panel__footer) { flex: none; }

  > .ui-dashboard-panel__body {
    flex: 1 1 auto;
    min-block-size: 0;
    overflow: auto;
    scrollbar-gutter: stable;
  }

  > .ui-dashboard-panel__body:focus-visible {
    outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
    outline-offset: calc(-1 * var(--ui-focus-ring-width));
  }
}

.ui-dashboard-panel:has(> .ui-dashboard-panel__sidebar) {
  container: ui-dashboard-panel ui-dashboard / inline-size;
  display: grid;
  grid-template-columns: min(var(--ui-dashboard-panel-sidebar-width, 14rem), 34%) minmax(0, 1fr);
  grid-template-rows: auto auto minmax(0, 1fr) auto;

  > .ui-dashboard-panel__header { grid-area: 1 / 1 / 2 / -1; }
  > .ui-dashboard-panel__body { grid-area: 3 / 2 / 4 / 3; min-inline-size: 0; }
  > .ui-dashboard-panel__footer { grid-area: 4 / 1 / 5 / -1; }
}

.ui-dashboard-panel__sidebar {
  --ui-dashboard-sidebar-default-background: var(--ui-color-surface-muted);
  --ui-dashboard-sidebar-default-divider: var(--ui-color-divider);
  --ui-dashboard-nav-hover-background: var(--ui-color-hover-shade);
  --ui-dashboard-nav-press-background: var(--ui-color-press-shade);

  grid-area: 3 / 1 / 4 / 2;
  min-inline-size: 0;
  min-block-size: 0;
  background: var(--ui-dashboard-sidebar-background, var(--ui-dashboard-sidebar-default-background));
}

@container ui-dashboard-panel (inline-size <= 42rem) {
  .ui-dashboard-panel__sidebar { grid-area: 2 / 1 / 3 / -1; }
  .ui-dashboard-panel:has(> .ui-dashboard-panel__sidebar) > .ui-dashboard-panel__body { grid-column: 1 / -1; }
}

.ui-dashboard-panel__header,
.ui-dashboard-panel__footer {
  border-color: var(--ui-color-divider);
  border-style: solid;
  border-width: 0;
}

.ui-dashboard-panel__header {
  border-block-end-width: 1px;
}

.ui-dashboard-panel__header[data-sticky] {
  position: sticky;
  z-index: 2;
  inset-block-start: var(--ui-dashboard-panel-sticky-offset, var(--ui-dashboard-frame-offset, 0px));
  background: var(--ui-dashboard-panel-header-background, var(--ui-dashboard-panel-background, var(--ui-dashboard-panel-surface)));
}

.ui-dashboard-panel__body,
.ui-dashboard-panel__footer {
  padding: var(--ui-dashboard-panel-padding, var(--ui-space-xl));
}

.ui-dashboard-panel__footer {
  border-block-start-width: 1px;
}

.ui-dashboard-panel__footer[data-floating] {
  align-self: end;
  box-sizing: border-box;
  inline-size: fit-content;
  max-inline-size: calc(100% - 2 * var(--ui-space-md));
  margin: var(--ui-space-md);
  margin-inline-start: auto;
  padding: var(--ui-space-sm) var(--ui-space-md);
  border: var(--ui-frame-border-width) solid var(--ui-color-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface-floating);
  backdrop-filter: var(--ui-floating-surface-filter);
  box-shadow: var(--ui-shadow-elevated);
}
</style>
