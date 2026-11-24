<script setup lang="ts">
import { ref, useTemplateRef, watch, type VNodeChild } from "vue";
import { attributeVariants, defineRecipe } from "../define-recipe";

const props = withDefaults(defineProps<{
  variant?: "flush" | "inset";
  fixedFrame?: boolean;
}>(), { variant: "flush" });
defineSlots<{ sidebar?(): VNodeChild; default(): VNodeChild; aside?(): VNodeChild }>();

const sidebar = useTemplateRef<HTMLDivElement>("sidebar");
const sidebarHeight = ref<number>();
watch([sidebar, () => props.variant === "inset" && props.fixedFrame], ([element, fixed], _, onCleanup) => {
  if (!element || !fixed) {
    sidebarHeight.value = undefined;
    return;
  }
  const measure = () => { sidebarHeight.value = element.getBoundingClientRect().height; };
  const observer = new ResizeObserver(measure);
  observer.observe(element, { box: "border-box" });
  measure();
  onCleanup(() => observer.disconnect());
}, { flush: "post" });

const dashboardRecipe = defineRecipe({
  slots: {
    root: { class: "ui-dashboard" },
    layout: { class: "ui-dashboard__layout" },
    content: { class: "ui-dashboard__content" },
  },
  variants: {
    surface: attributeVariants("root", ["data-variant"], ["flush", "inset"]),
    frame: { fixed: { root: { "data-fixed-frame": "" } } },
    navigation: { sidebar: { layout: { class: "ui-dashboard__layout--with-sidebar" } } },
    content: { split: { content: { class: "ui-dashboard__content--split" } } },
  },
});
</script>

<template>
  <div v-bind="dashboardRecipe({ surface: variant, frame: variant === 'inset' && fixedFrame ? 'fixed' : undefined }).root">
    <div v-bind="dashboardRecipe({ navigation: $slots.sidebar ? 'sidebar' : undefined }).layout"
      :style="sidebarHeight === undefined ? undefined : { '--ui-dashboard-frame-sidebar-height': `${sidebarHeight}px` }">
      <div v-if="$slots.sidebar" ref="sidebar" class="ui-dashboard__sidebar">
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
  --ui-dashboard-frame-offset: initial;

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-block-size: var(--ui-dashboard-available-height);
}

.ui-dashboard__layout--with-sidebar {
  grid-template-columns: var(--ui-dashboard-sidebar-width, 15rem) minmax(0, 1fr);
}

.ui-dashboard__sidebar {
  --ui-dashboard-sidebar-default-background: var(--ui-color-surface-muted);
  --ui-dashboard-sidebar-default-divider: var(--ui-color-divider);

  position: sticky;
  z-index: 1;
  inset-block-start: 0;
  block-size: var(--ui-dashboard-sidebar-height, var(--ui-dashboard-height, 100dvh));
  min-inline-size: 0;
}

.ui-dashboard__content {
  display: grid;
  grid-template-areas: "primary";
  grid-template-columns: minmax(0, 1fr);
}

.ui-dashboard__content--split {
  grid-template-areas: "primary aside";
  grid-template-columns: minmax(0, 1fr) var(--ui-dashboard-aside-width, minmax(13rem, 28%));
}

.ui-dashboard__primary,
.ui-dashboard__aside {
  min-inline-size: 0;
}

.ui-dashboard__primary { grid-area: primary; }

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

.ui-dashboard[data-fixed-frame] > .ui-dashboard__layout {
  --ui-dashboard-frame-offset: var(--ui-dashboard-frame-top, var(--ui-space-sm));
  --ui-dashboard-frame-canvas: var(--ui-dashboard-background, var(--ui-color-surface-muted));

  > .ui-dashboard__sidebar {
    inset-block-start: var(--ui-space-sm);
  }

  > .ui-dashboard__content {
    isolation: isolate;
    overflow: visible;
    border: 0;
    background: transparent;

    > :is(.ui-dashboard__primary, .ui-dashboard__aside) {
      isolation: isolate;
    }

    > :is(.ui-dashboard__primary, .ui-dashboard__aside) > :deep(.ui-dashboard-panel[data-variant="plain"]) {
      background: var(--ui-dashboard-panel-background, transparent);
    }

    /* The two frame layers share the content tracks and leave them in document flow. */
    &::before,
    &::after {
      position: sticky;
      grid-area: 1 / 1 / -1 / -1;
      align-self: start;
      inset-block-start: var(--ui-dashboard-frame-offset);
      box-sizing: border-box;
      block-size: max(0px, calc(100dvh - var(--ui-dashboard-frame-offset) - var(--ui-space-sm)));
      border-radius: var(--ui-radius-lg);
      pointer-events: none;
      content: "";
    }

    &::before {
      z-index: -1;
      background: var(--ui-color-surface);
    }

    &::after {
      z-index: 1;
      border: 1px solid var(--ui-color-divider);
      box-shadow: 0 0 0 var(--ui-space-sm) var(--ui-dashboard-frame-canvas);
    }
  }
}

.ui-dashboard__aside {
  display: grid;
  grid-area: aside;
  border-inline-start: 1px solid var(--ui-color-divider);
}

@container ui-dashboard (inline-size <= 49rem) {
  .ui-dashboard__content--split {
    grid-template-areas: "primary" "aside";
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

  .ui-dashboard[data-fixed-frame] > .ui-dashboard__layout > .ui-dashboard__sidebar {
    box-shadow: 0 calc(-1 * var(--ui-space-sm)) var(--ui-dashboard-frame-canvas);
  }

  .ui-dashboard[data-fixed-frame] > .ui-dashboard__layout--with-sidebar {
    --ui-dashboard-frame-offset: var(--ui-dashboard-frame-top, calc(2 * var(--ui-space-sm) + var(--ui-dashboard-frame-sidebar-height, 0px)));
  }
}
</style>
