<script setup lang="ts">
import { computed } from "vue";
import { attributeVariants, defineRecipe } from "../define-recipe";

const panelRecipe = defineRecipe({
  slots: { root: { class: "ui-dashboard-panel" }, header: { class: "ui-dashboard-panel__header" } },
  variants: {
    surface: attributeVariants("root", ["data-variant"], ["plain", "outlined", "subtle"]),
    header: { sticky: { header: { "data-sticky": "true" } } },
  },
  defaults: { surface: "plain" },
});
const props = withDefaults(
  defineProps<{
    as?: "div" | "main" | "section" | "article" | "aside";
    variant?: "plain" | "outlined" | "subtle";
    stickyHeader?: boolean;
  }>(),
  { as: "div", variant: "plain" },
);
const styles = computed(() => panelRecipe({ surface: props.variant, header: props.stickyHeader ? "sticky" : undefined }));
</script>

<template>
  <component :is="as" v-bind="styles.root">
    <header v-if="$slots.header || $slots.toolbar" v-bind="styles.header">
      <slot name="header" />
      <slot name="toolbar" />
    </header>
    <div class="ui-dashboard-panel__body">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="ui-dashboard-panel__footer">
      <slot name="footer" />
    </footer>
  </component>
</template>

<style scoped>
.ui-dashboard-panel {
  min-inline-size: 0;
  background: var(--ui-dashboard-panel-background, var(--ui-color-surface));
}

.ui-dashboard-panel[data-variant="outlined"] {
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-panel-radius);
}

.ui-dashboard-panel[data-variant="subtle"] {
  border-radius: var(--ui-panel-radius);
  background: var(--ui-dashboard-panel-background, var(--ui-color-surface-muted));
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
  inset-block-start: var(--ui-dashboard-panel-sticky-offset, 0px);
  background: var(--ui-dashboard-panel-header-background, var(--ui-dashboard-panel-background, var(--ui-color-surface)));
}

.ui-dashboard-panel__body,
.ui-dashboard-panel__footer {
  padding: var(--ui-dashboard-panel-padding, var(--ui-space-xl));
}

.ui-dashboard-panel__footer {
  border-block-start-width: 1px;
}
</style>
