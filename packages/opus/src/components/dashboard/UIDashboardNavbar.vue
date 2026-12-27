<script setup lang="ts">
import type { VNodeChild } from 'vue'

defineProps<{
  /** Title shown after the leading content, at the height and type size of small controls. */
  title?: string
}>()
defineSlots<{
  leading?(): VNodeChild
  /** Replaces the title text, for example with a heading element. */
  title?(): VNodeChild
  default?(): VNodeChild
  trailing?(): VNodeChild
}>()
</script>

<template>
  <div class="opus-dashboard-navbar">
    <div v-if="$slots['leading']" class="opus-dashboard-navbar__leading">
      <slot name="leading" />
    </div>
    <div v-if="$slots['title'] || title" class="opus-dashboard-navbar__title opus-control-text" data-opus-control-size="sm">
      <slot name="title">{{ title }}</slot>
    </div>
    <div v-if="$slots['default']" class="opus-dashboard-navbar__content">
      <slot />
    </div>
    <div v-if="$slots['trailing']" class="opus-dashboard-navbar__trailing">
      <slot name="trailing" />
    </div>
  </div>
</template>

<style scoped>
.opus-dashboard-navbar {
  min-block-size: var(--opus-dashboard-navbar-height, calc(var(--opus-control-height-sm) + 2 * var(--opus-space-sm)));
  box-sizing: border-box;
  padding: var(--opus-space-sm) var(--opus-dashboard-bar-padding-inline, var(--opus-panel-padding));
}

.opus-dashboard-navbar__title {
  font-weight: var(--opus-font-weight-semibold);
}

/* A heading passed to the title slot takes the title's type and spacing. */
.opus-dashboard-navbar__title > :slotted(:where(h1, h2, h3, h4, h5, h6, p)) {
  margin: 0;
  font: inherit;
}

.opus-dashboard-navbar__content {
  flex: 1 1 10rem;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.opus-dashboard-navbar__leading,
.opus-dashboard-navbar__trailing {
  min-inline-size: 0;
}

.opus-dashboard-navbar__trailing {
  margin-inline-start: auto;
}
</style>
