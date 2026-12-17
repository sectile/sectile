<script setup lang="ts">
import { createTooltipGroup } from '@sectile/vue/tooltip'
import { useLayoutBasis } from '@sectile/vue/layout-basis'
import { computed, useTemplateRef, type VNodeChild } from 'vue'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { DashboardSidebarScope } from './dashboard-sidebar.context'

const props = withDefaults(defineProps<{
  variant?: 'flush' | 'inset'
  collapsibleSidebar?: boolean
}>(), { variant: 'flush', collapsibleSidebar: false })
const sidebarCollapsed = defineModel<boolean>('sidebarCollapsed', { default: false })
defineSlots<{ sidebar?(): VNodeChild; default(): VNodeChild; aside?(): VNodeChild }>()

const layout = useTemplateRef<HTMLDivElement>('layout')
const sidebar = useTemplateRef<HTMLDivElement>('sidebar')
const basisProbe = useTemplateRef<HTMLSpanElement>('basis')
// The stacked mode is a container query; its probe resizes when the projection flips.
const basis = useLayoutBasis(() => {
  const container = layout.value, probe = basisProbe.value, element = sidebar.value
  const inset = props.variant === 'inset'
  if (!container || !probe || !element || (!inset && !props.collapsibleSidebar)) return undefined
  return { element: container, marker: probe, property: '--opus-dashboard-stacked', ...(inset ? { allocations: [element] } : {}) }
})
const stacked = computed(() => props.collapsibleSidebar && basis.value.projection === '1')
const sidebarHeight = computed(() => props.variant === 'inset' ? basis.value.allocations?.[0]?.blockSize : undefined)
const collapsible = computed(() => props.collapsibleSidebar && !stacked.value)
const collapsed = computed(() => collapsible.value && sidebarCollapsed.value)
const sidebarState = {
  collapsible,
  collapsed,
  tooltipGroup: createTooltipGroup(),
  setCollapsed(value: boolean) { sidebarCollapsed.value = value },
}

const dashboardRecipe = defineRecipe({
  slots: {
    root: { class: 'opus-dashboard' },
    layout: { class: 'opus-dashboard__layout' },
    content: { class: 'opus-dashboard__content' },
  },
  variants: {
    surface: attributeVariants('root', ['data-variant'], ['flush', 'inset']),
    navigation: { sidebar: { layout: { class: 'opus-dashboard__layout--with-sidebar' } } },
    sidebar: {
      expanded: { layout: { 'data-sidebar-collapsible': '' } },
      collapsed: { layout: { 'data-sidebar-collapsible': '', 'data-sidebar-collapsed': '' } },
    },
    content: { split: { content: { class: 'opus-dashboard__content--split' } } },
  },
})
</script>

<template>
  <div v-bind="dashboardRecipe({ surface: variant }).root">
    <div ref="layout" v-bind="dashboardRecipe({ navigation: $slots['sidebar'] ? 'sidebar' : undefined, sidebar: collapsible ? (collapsed ? 'collapsed' : 'expanded') : undefined }).layout"
      :style="sidebarHeight === undefined ? undefined : { '--opus-dashboard-frame-sidebar-height': `${sidebarHeight}px` }">
      <span ref="basis" class="opus-dashboard__basis" aria-hidden="true" />
      <div v-if="$slots['sidebar']" ref="sidebar" class="opus-dashboard__sidebar">
        <DashboardSidebarScope :state="sidebarState">
          <slot name="sidebar" />
        </DashboardSidebarScope>
      </div>
      <div v-bind="dashboardRecipe({ content: $slots['aside'] ? 'split' : undefined }).content">
        <div class="opus-dashboard__primary">
          <slot />
        </div>
        <div v-if="$slots['aside']" class="opus-dashboard__aside">
          <slot name="aside" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The measured sidebar height is written on the layout and read only there. It does not inherit, so a new measurement
   restyles the layout instead of every element in the dashboard. */
@property --opus-dashboard-frame-sidebar-height {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

.opus-dashboard {
  --opus-dashboard-rail-surface: color-mix(in srgb, var(--opus-color-surface-muted) 94%, var(--opus-color-text));

  container: opus-dashboard / inline-size;
  isolation: isolate;
  min-inline-size: 0;
  background: var(--opus-dashboard-background, var(--opus-color-surface));
  color: var(--opus-color-text);
}

.opus-dashboard__layout {
  --opus-dashboard-available-height: var(--opus-dashboard-height, 100dvh);
  --opus-dashboard-frame-offset: initial;
  --opus-dashboard-stacked: 0;
  --opus-dashboard-sidebar-rail-width: var(--opus-dashboard-sidebar-collapsed-width, calc(var(--opus-control-height-md) + 2 * var(--opus-space-md)));

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-block-size: var(--opus-dashboard-available-height);
}

.opus-dashboard__layout--with-sidebar {
  grid-template-columns: var(--opus-dashboard-sidebar-width, 15rem) minmax(0, 1fr);
}

/* Layout basis probe: its inline size follows the stacked projection, so a flip is observed. */
.opus-dashboard__basis {
  position: absolute;
  inline-size: calc(1px + var(--opus-dashboard-stacked) * 1px);
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  pointer-events: none;
}

@container opus-dashboard (inline-size > 42rem) {
  .opus-dashboard__layout--with-sidebar[data-sidebar-collapsible] {
    transition: grid-template-columns var(--opus-motion-standard) var(--opus-ease-out);
  }

  .opus-dashboard__layout--with-sidebar[data-sidebar-collapsed],
  [data-opus-sidebar-collapsed] .opus-dashboard__layout--with-sidebar[data-sidebar-collapsible] {
    grid-template-columns: var(--opus-dashboard-sidebar-rail-width) minmax(0, 1fr);
  }

  /* The restored state takes over without animating from the expanded markup it replaces. The attribute stays while the
   * rail is collapsed, so the sidebar's parts keep the feedback fade and drop only their movement. */
  [data-opus-sidebar-collapsed] .opus-dashboard__layout,
  [data-opus-sidebar-collapsed] .opus-dashboard__layout :deep(.opus-dashboard-sidebar) {
    transition: none !important;
  }

  [data-opus-sidebar-collapsed] .opus-dashboard__layout :deep(.opus-dashboard-sidebar *) {
    transition: var(--opus-transition-feedback) !important;
  }
}

.opus-dashboard__sidebar {
  --opus-dashboard-sidebar-default-background: var(--opus-dashboard-rail-surface);
  --opus-dashboard-sidebar-default-divider: var(--opus-color-divider);

  position: sticky;
  z-index: 1;
  inset-block-start: 0;
  block-size: var(--opus-dashboard-sidebar-height, var(--opus-dashboard-height, 100dvh));
  min-inline-size: 0;
}

.opus-dashboard__content {
  display: grid;
  grid-template-areas: "primary";
  grid-template-columns: minmax(0, 1fr);
}

.opus-dashboard__content--split {
  grid-template-areas: "primary aside";
  grid-template-columns: minmax(0, 1fr) var(--opus-dashboard-aside-width, minmax(13rem, 28%));
}

.opus-dashboard__primary,
.opus-dashboard__aside {
  min-inline-size: 0;
}

.opus-dashboard__primary { grid-area: primary; }

.opus-dashboard[data-variant="inset"] {
  background: var(--opus-dashboard-background, var(--opus-dashboard-rail-surface));

  > .opus-dashboard__layout {
    --opus-dashboard-available-height: calc(var(--opus-dashboard-height, 100dvh) - 2 * var(--opus-space-sm));
    --opus-dashboard-frame-offset: var(--opus-dashboard-frame-top, var(--opus-space-sm));
    --opus-dashboard-frame-canvas: var(--opus-dashboard-background, var(--opus-dashboard-rail-surface));

    box-sizing: border-box;
    gap: var(--opus-space-sm);
    min-block-size: var(--opus-dashboard-height, 100dvh);
    padding: var(--opus-space-sm);
  }

  > .opus-dashboard__layout > .opus-dashboard__sidebar {
    --opus-dashboard-sidebar-default-background: transparent;
    --opus-dashboard-sidebar-default-divider: transparent;

    inset-block-start: var(--opus-space-sm);
    block-size: var(--opus-dashboard-sidebar-height, var(--opus-dashboard-available-height));
  }

  > .opus-dashboard__layout > .opus-dashboard__content {
    min-inline-size: 0;
    isolation: isolate;

    > :is(.opus-dashboard__primary, .opus-dashboard__aside) {
      isolation: isolate;
    }

    > :is(.opus-dashboard__primary, .opus-dashboard__aside) > :deep(.opus-dashboard-panel[data-variant="plain"]) {
      background: var(--opus-dashboard-panel-background, transparent);
    }

    /* The two frame layers share the content tracks and leave them in document flow. */
    &::before,
    &::after {
      position: sticky;
      grid-area: 1 / 1 / -1 / -1;
      align-self: start;
      inset-block-start: var(--opus-dashboard-frame-offset);
      box-sizing: border-box;
      block-size: max(0px, min(
        var(--opus-dashboard-available-height),
        calc(100dvh - var(--opus-dashboard-frame-offset) - var(--opus-space-sm))
      ));
      border-radius: var(--opus-radius-lg);
      pointer-events: none;
      content: "";
    }

    &::before {
      z-index: -1;
      background: var(--opus-color-surface);
    }

    &::after {
      z-index: 1;
      border: 1px solid var(--opus-color-divider);
      box-shadow: 0 0 0 var(--opus-space-sm) var(--opus-dashboard-frame-canvas);
    }
  }
}

.opus-dashboard__aside {
  display: grid;
  grid-area: aside;
  border-inline-start: 1px solid var(--opus-color-divider);
}

@container opus-dashboard (inline-size <= 49rem) {
  .opus-dashboard__content--split {
    grid-template-areas: "primary" "aside";
    grid-template-columns: minmax(0, 1fr);
  }

  .opus-dashboard__aside {
    border-inline-start: 0;
    border-block-start: 1px solid var(--opus-color-divider);
  }
}

/* A panel navigation along the frame's start edge ends at the frame's bottom corner, so it and its own surface follow
   the frame's radius instead of showing a square corner outside it. A navigation that also starts at the frame's top
   corner (beside the header instead of below it) opts in to that corner with --opus-dashboard-panel-sidebar-start-corner. */
@container opus-dashboard-panel (inline-size > 42rem) {
  .opus-dashboard[data-variant="inset"] > .opus-dashboard__layout > .opus-dashboard__content > .opus-dashboard__primary >
    :deep(.opus-dashboard-panel[data-sidebar] > .opus-dashboard-panel__sidebar) {
    overflow: clip;
    border-start-start-radius: var(--opus-dashboard-panel-sidebar-start-corner, 0);
    border-end-start-radius: var(--opus-radius-lg);
  }

  /* A navigation component paints its own surface, so the wrapper's must not show behind its rounded corners. */
  .opus-dashboard[data-variant="inset"] > .opus-dashboard__layout > .opus-dashboard__content > .opus-dashboard__primary >
    :deep(.opus-dashboard-panel[data-sidebar] > .opus-dashboard-panel__sidebar:has(> .opus-dashboard-sidebar)) {
    background: none;
  }

  /* A sticky navigation stays at the frame while the panel scrolls, so its own surface needs the corners too. */
  .opus-dashboard[data-variant="inset"] > .opus-dashboard__layout > .opus-dashboard__content > .opus-dashboard__primary >
    :deep(.opus-dashboard-panel[data-sidebar] > .opus-dashboard-panel__sidebar > .opus-dashboard-sidebar) {
    overflow: clip;
    border-start-start-radius: var(--opus-dashboard-panel-sidebar-start-corner, 0);
    border-end-start-radius: var(--opus-radius-lg);
  }
}

@container opus-dashboard (inline-size <= 42rem) {
  .opus-dashboard__layout--with-sidebar {
    --opus-dashboard-stacked: 1;

    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }

  .opus-dashboard__sidebar,
  .opus-dashboard[data-variant="inset"] > .opus-dashboard__layout > .opus-dashboard__sidebar {
    block-size: auto;
  }

  .opus-dashboard[data-variant="inset"] > .opus-dashboard__layout > .opus-dashboard__sidebar {
    --opus-dashboard-sidebar-default-background: var(--opus-dashboard-rail-surface);
    --opus-dashboard-sidebar-default-divider: var(--opus-color-divider);
    box-shadow: 0 calc(-1 * var(--opus-space-sm)) var(--opus-dashboard-frame-canvas);
  }

  .opus-dashboard[data-variant="inset"] > .opus-dashboard__layout--with-sidebar {
    --opus-dashboard-frame-offset: var(--opus-dashboard-frame-top, calc(2 * var(--opus-space-sm) + var(--opus-dashboard-frame-sidebar-height, 0px)));
  }
}
</style>
