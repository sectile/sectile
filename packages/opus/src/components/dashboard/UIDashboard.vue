<script setup lang="ts">
import { createTooltipGroup } from "@sectile/vue/tooltip";
import { computed, ref, useTemplateRef, watch, type VNodeChild } from "vue";
import { attributeVariants, defineRecipe } from "../shared/recipe-variants";
import { DashboardSidebarScope } from "./dashboard-sidebar-context";

const props = withDefaults(defineProps<{
  variant?: "flush" | "inset";
  collapsibleSidebar?: boolean;
}>(), { variant: "flush", collapsibleSidebar: false });
const sidebarCollapsed = defineModel<boolean>("sidebarCollapsed", { default: false });
defineSlots<{ sidebar?(): VNodeChild; default(): VNodeChild; aside?(): VNodeChild }>();

const layout = useTemplateRef<HTMLDivElement>("layout");
const sidebar = useTemplateRef<HTMLDivElement>("sidebar");
const sidebarHeight = ref<number>();
const stacked = ref(false);
const collapsible = computed(() => props.collapsibleSidebar && !stacked.value);
const collapsed = computed(() => collapsible.value && sidebarCollapsed.value);
const sidebarState = {
  collapsible,
  collapsed,
  tooltipGroup: createTooltipGroup(),
  setCollapsed(value: boolean) { sidebarCollapsed.value = value; },
};

watch([layout, sidebar, () => props.variant, () => props.collapsibleSidebar], ([container, element, variant, canCollapse], _, onCleanup) => {
  if (!container || !element || (variant !== "inset" && !canCollapse)) {
    sidebarHeight.value = undefined;
    stacked.value = false;
    return;
  }
  const measureMode = () => {
    stacked.value = canCollapse && getComputedStyle(container).getPropertyValue("--ui-dashboard-stacked").trim() === "1";
  };
  let inlineSize: number | undefined;
  const observer = new ResizeObserver(entries => {
    for (const entry of entries) {
      const box = entry.borderBoxSize?.[0];
      if (entry.target === element) {
        sidebarHeight.value = box?.blockSize ?? element.getBoundingClientRect().height;
      } else {
        const nextSize = box?.inlineSize ?? entry.contentRect.width;
        if (nextSize === inlineSize) continue;
        inlineSize = nextSize;
        measureMode();
      }
    }
  });
  if (variant === "inset") observer.observe(element, { box: "border-box" });
  if (canCollapse) observer.observe(container, { box: "border-box" });
  sidebarHeight.value = variant === "inset" ? element.getBoundingClientRect().height : undefined;
  measureMode();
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
    navigation: { sidebar: { layout: { class: "ui-dashboard__layout--with-sidebar" } } },
    sidebar: {
      expanded: { layout: { "data-sidebar-collapsible": "" } },
      collapsed: { layout: { "data-sidebar-collapsible": "", "data-sidebar-collapsed": "" } },
    },
    content: { split: { content: { class: "ui-dashboard__content--split" } } },
  },
});
</script>

<template>
  <div v-bind="dashboardRecipe({ surface: variant }).root">
    <div ref="layout" v-bind="dashboardRecipe({ navigation: $slots.sidebar ? 'sidebar' : undefined, sidebar: collapsible ? (collapsed ? 'collapsed' : 'expanded') : undefined }).layout"
      :style="sidebarHeight === undefined ? undefined : { '--ui-dashboard-frame-sidebar-height': `${sidebarHeight}px` }">
      <div v-if="$slots.sidebar" ref="sidebar" class="ui-dashboard__sidebar">
        <DashboardSidebarScope :state="sidebarState">
          <slot name="sidebar" />
        </DashboardSidebarScope>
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
  --ui-dashboard-rail-surface: color-mix(in srgb, var(--ui-color-surface-muted) 94%, var(--ui-color-text));

  container: ui-dashboard / inline-size;
  isolation: isolate;
  min-inline-size: 0;
  background: var(--ui-dashboard-background, var(--ui-color-surface));
  color: var(--ui-color-text);
}

.ui-dashboard__layout {
  --ui-dashboard-available-height: var(--ui-dashboard-height, 100dvh);
  --ui-dashboard-frame-offset: initial;
  --ui-dashboard-stacked: 0;
  --ui-dashboard-sidebar-rail-width: var(--ui-dashboard-sidebar-collapsed-width, calc(var(--ui-control-height) + 2 * var(--ui-space-md)));

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-block-size: var(--ui-dashboard-available-height);
}

.ui-dashboard__layout--with-sidebar {
  grid-template-columns: var(--ui-dashboard-sidebar-width, 15rem) minmax(0, 1fr);
}

@container ui-dashboard (inline-size > 42rem) {
  .ui-dashboard__layout--with-sidebar[data-sidebar-collapsible] {
    transition: grid-template-columns var(--ui-motion-standard) var(--ui-ease-out);
  }

  .ui-dashboard__layout--with-sidebar[data-sidebar-collapsed] {
    grid-template-columns: var(--ui-dashboard-sidebar-rail-width) minmax(0, 1fr);
  }
}

.ui-dashboard__sidebar {
  --ui-dashboard-sidebar-default-background: var(--ui-dashboard-rail-surface);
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
  background: var(--ui-dashboard-background, var(--ui-dashboard-rail-surface));

  > .ui-dashboard__layout {
    --ui-dashboard-available-height: calc(var(--ui-dashboard-height, 100dvh) - 2 * var(--ui-space-sm));
    --ui-dashboard-frame-offset: var(--ui-dashboard-frame-top, var(--ui-space-sm));
    --ui-dashboard-frame-canvas: var(--ui-dashboard-background, var(--ui-dashboard-rail-surface));

    box-sizing: border-box;
    gap: var(--ui-space-sm);
    min-block-size: var(--ui-dashboard-height, 100dvh);
    padding: var(--ui-space-sm);
  }

  > .ui-dashboard__layout > .ui-dashboard__sidebar {
    --ui-dashboard-sidebar-default-background: transparent;
    --ui-dashboard-sidebar-default-divider: transparent;

    inset-block-start: var(--ui-space-sm);
    block-size: var(--ui-dashboard-sidebar-height, var(--ui-dashboard-available-height));
  }

  > .ui-dashboard__layout > .ui-dashboard__content {
    min-inline-size: 0;
    isolation: isolate;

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
      block-size: max(0px, min(
        var(--ui-dashboard-available-height),
        calc(100dvh - var(--ui-dashboard-frame-offset) - var(--ui-space-sm))
      ));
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
    --ui-dashboard-stacked: 1;

    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }

  .ui-dashboard__sidebar,
  .ui-dashboard[data-variant="inset"] > .ui-dashboard__layout > .ui-dashboard__sidebar {
    block-size: auto;
  }

  .ui-dashboard[data-variant="inset"] > .ui-dashboard__layout > .ui-dashboard__sidebar {
    --ui-dashboard-sidebar-default-background: var(--ui-dashboard-rail-surface);
    --ui-dashboard-sidebar-default-divider: var(--ui-color-divider);
    box-shadow: 0 calc(-1 * var(--ui-space-sm)) var(--ui-dashboard-frame-canvas);
  }

  .ui-dashboard[data-variant="inset"] > .ui-dashboard__layout--with-sidebar {
    --ui-dashboard-frame-offset: var(--ui-dashboard-frame-top, calc(2 * var(--ui-space-sm) + var(--ui-dashboard-frame-sidebar-height, 0px)));
  }
}
</style>
