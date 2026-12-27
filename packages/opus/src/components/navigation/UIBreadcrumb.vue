<script setup lang="ts" generic="Item extends BreadcrumbItem">
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { NextIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { UIAnchor } from './anchor'
import type { BreadcrumbItem } from './breadcrumb.contracts'
import { navigationMessages } from './navigation.messages'

const { items, label, size = 'md' } = defineProps<{
  /** From the outermost place to the current one, which is the last. */
  items: readonly Item[]
  label?: string
  size?: ControlSize
  /** Keeps the path in one line and shortens its texts instead of wrapping, as in a toolbar. */
  truncate?: boolean
}>()
defineSlots<{ item?(state: { item: Item; current: boolean }): unknown }>()
const messages = useMessages('navigation', navigationMessages)
</script>

<template>
  <nav class="opus-breadcrumb" v-bind="controlRecipe({ size }).root" :data-truncate="truncate || undefined" :aria-label="label ?? messages.breadcrumb">
    <ol class="opus-breadcrumb__list">
      <li v-for="(item, index) in items" :key="index" class="opus-breadcrumb__item">
        <component :is="index < items.length - 1 && (item.to ?? item.href) !== undefined ? UIAnchor : 'span'" class="opus-breadcrumb__place"
          v-bind="index === items.length - 1 ? { 'aria-current': 'page' } : (item.to ?? item.href) === undefined ? {} : { to: item.to, href: item.href }">
          <slot name="item" :item="item" :current="index === items.length - 1">
            <UIItemIcon :icon="item.icon" />
            <UIOverflowText :text="item.label" trigger="parent" />
          </slot>
        </component>
        <NextIcon v-if="index < items.length - 1" class="opus-breadcrumb__separator" aria-hidden="true" />
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.opus-breadcrumb {
  --opus-icon-size: var(--opus-control-size-icon);

  min-inline-size: 0;
  /* A path has no frame, so it starts at the edge of its place. */
  padding: 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-control-size-font);
}

.opus-breadcrumb__list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}

.opus-breadcrumb__item,
.opus-breadcrumb__place {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}

/* A line is as high as a control of the size, so the path lines up with the buttons of a toolbar. */
.opus-breadcrumb__item {
  max-inline-size: 100%;
  block-size: var(--opus-control-size-height);
}

.opus-breadcrumb__place {
  --opus-anchor-ink: var(--opus-color-text-muted);
  --opus-anchor-ink-hover: var(--opus-color-text);

  block-size: 100%;
}

.opus-breadcrumb__place[aria-current] {
  color: var(--opus-color-text);
  font-weight: var(--opus-font-weight-medium);
}

.opus-breadcrumb__separator {
  flex: none;
  inline-size: var(--opus-icon-size-sm);
  block-size: var(--opus-icon-size-sm);
}

/* The current place gives way last. */
.opus-breadcrumb[data-truncate] {
  > .opus-breadcrumb__list { flex-wrap: nowrap; }

  .opus-breadcrumb__item:last-child { flex-shrink: 0.5; }
}
</style>
