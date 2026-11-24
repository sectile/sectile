<script setup lang="ts">
import type { VNodeChild } from "vue";
import { attributeVariants, defineRecipe } from "../define-recipe";

withDefaults(defineProps<{ variant?: "flush" | "inset" }>(), { variant: "flush" });
defineSlots<{ sidebar?(): VNodeChild; default(): VNodeChild; aside?(): VNodeChild }>();

const dashboardRecipe = defineRecipe({
  slots: {
    root: { class: "ui-dashboard" },
    layout: { class: "ui-dashboard__layout" },
    content: { class: "ui-dashboard__content" },
  },
  variants: {
    surface: attributeVariants("root", ["data-variant"], ["flush", "inset"]),
    navigation: { sidebar: { layout: { class: "ui-dashboard__layout--with-sidebar" } } },
    content: { split: { content: { class: "ui-dashboard__content--split" } } },
  },
});
</script>

<template>
  <div v-bind="dashboardRecipe({ surface: variant }).root">
    <div v-bind="dashboardRecipe({ navigation: $slots.sidebar ? 'sidebar' : undefined }).layout">
      <div v-if="$slots.sidebar" class="ui-dashboard__sidebar">
        <slot name="sidebar" />
      </div>
      <div v-bind="dashboardRecipe({ content: $slots.aside ? 'split' : undefined }).content">
        <div class="ui-dashboard__primary">
          <slot />
        </div>
        <div v-if="$slots.aside" class="ui-dashboard__aside">
          <slot name="aside" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ui-dashboard {
  container: ui-dashboard / inline-size;
  isolation: isolate;
  min-inline-size: 0;
  background: var(--ui-dashboard-background, var(--ui-color-surface));
  color: var(--ui-color-text);
}

.ui-dashboard__layout {
  --ui-dashboard-available-height: var(--ui-dashboard-height, 100dvh);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-block-size: var(--ui-dashboard-available-height);
}

.ui-dashboard__layout--with-sidebar {
  grid-template-columns: var(--ui-dashboard-sidebar-width, 15rem) minmax(0, 1fr);
}

.ui-dashboard__sidebar {
  --ui-dashboard-sidebar-default-background: var(--ui-color-surface);
  --ui-dashboard-sidebar-default-divider: var(--ui-color-divider);

  position: sticky;
  z-index: 1;
  inset-block-start: 0;
  block-size: var(--ui-dashboard-sidebar-height, var(--ui-dashboard-height, 100dvh));
  min-inline-size: 0;
}

.ui-dashboard__content {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.ui-dashboard__content--split {
  grid-template-columns: minmax(0, 1fr) var(--ui-dashboard-aside-width, minmax(13rem, 28%));
}

.ui-dashboard__primary,
.ui-dashboard__aside {
  min-inline-size: 0;
}

.ui-dashboard[data-variant="inset"] {
  background: var(--ui-dashboard-background, var(--ui-color-surface-muted));

  > .ui-dashboard__layout {
    --ui-dashboard-available-height: calc(var(--ui-dashboard-height, 100dvh) - 2 * var(--ui-space-sm));

    box-sizing: border-box;
    gap: var(--ui-space-sm);
    min-block-size: var(--ui-dashboard-height, 100dvh);
    padding: var(--ui-space-sm);
  }

  > .ui-dashboard__layout > .ui-dashboard__sidebar {
    --ui-dashboard-sidebar-default-background: transparent;
    --ui-dashboard-sidebar-default-divider: transparent;

    block-size: var(--ui-dashboard-sidebar-height, var(--ui-dashboard-available-height));
  }

  > .ui-dashboard__layout > .ui-dashboard__content {
    min-inline-size: 0;
    overflow: clip;
    border: 1px solid var(--ui-color-divider);
    border-radius: var(--ui-radius-lg);
    background: var(--ui-color-surface);
  }
}

.ui-dashboard__aside {
  display: grid;
  border-inline-start: 1px solid var(--ui-color-divider);
}

@container ui-dashboard (inline-size <= 49rem) {
  .ui-dashboard__content--split {
    grid-template-columns: minmax(0, 1fr);
  }

  .ui-dashboard__aside {
    border-inline-start: 0;
    border-block-start: 1px solid var(--ui-color-divider);
  }
}

@container ui-dashboard (inline-size <= 42rem) {
  .ui-dashboard__layout--with-sidebar {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }

  .ui-dashboard__sidebar,
  .ui-dashboard[data-variant="inset"] > .ui-dashboard__layout > .ui-dashboard__sidebar {
    block-size: auto;
  }

  .ui-dashboard[data-variant="inset"] > .ui-dashboard__layout > .ui-dashboard__sidebar {
    --ui-dashboard-sidebar-default-background: var(--ui-color-surface-muted);
    --ui-dashboard-sidebar-default-divider: var(--ui-color-divider);
  }
}
</style>
