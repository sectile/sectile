<script setup lang="ts">
import type { Component } from 'vue'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'

withDefaults(defineProps<{
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger'
  dot?: boolean
  icon?: Component
}>(), { tone: 'neutral' })

const badgeRecipe = defineRecipe({
  slots: { root: { class: 'opus-badge' } },
  variants: { tone: attributeVariants('root', ['data-tone'], ['neutral', 'accent', 'success', 'warning', 'danger']) },
  defaults: { tone: 'neutral' },
})
</script>

<template>
  <span v-bind="badgeRecipe({ tone }).root">
    <UIItemIcon v-if="icon" class="opus-badge__icon" :icon="icon" />
    <span v-else-if="dot" class="opus-badge__dot" aria-hidden="true" />
    <UIOverflowText v-if="$slots['default']" class="opus-badge__label" trigger="parent"><slot /></UIOverflowText>
  </span>
</template>

<style scoped>
.opus-badge {
  --opus-badge-fill: var(--opus-color-fill);
  --opus-badge-ink: var(--opus-color-text-muted);

  display: inline-flex;
  box-sizing: border-box;
  block-size: calc(1lh + 2 * var(--opus-space-2xs));
  /* A grid or a column would stretch a badge into a bar. */
  inline-size: fit-content;
  min-inline-size: 0;
  max-inline-size: 100%;
  align-items: center;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-2xs) var(--opus-space-sm);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-badge-fill);
  color: var(--opus-badge-ink);
  font-size: var(--opus-font-size-caption);
  font-weight: var(--opus-font-weight-medium);
  line-height: var(--opus-line-height-body);
}

.opus-badge__icon {
  --opus-icon-size: min(1rem, 1lh);

  overflow: hidden;
}

.opus-badge__icon :deep(svg) {
  max-inline-size: var(--opus-icon-size);
  max-block-size: var(--opus-icon-size);
}

.opus-badge__label {
  max-block-size: 1lh;
}

.opus-badge__label:has(.opus-overflow-text__track:empty) {
  display: none;
}

.opus-badge__dot {
  flex: 0 0 0.375rem;
  block-size: 0.375rem;
  border-radius: 50%;
  background: currentColor;
}

.opus-badge[data-tone="accent"] { --opus-badge-fill: var(--opus-color-accent-soft); --opus-badge-ink: var(--opus-color-accent-ink); }
.opus-badge[data-tone="success"] { --opus-badge-fill: var(--opus-color-success-soft); --opus-badge-ink: var(--opus-color-success-ink); }
.opus-badge[data-tone="warning"] { --opus-badge-fill: var(--opus-color-warning-soft); --opus-badge-ink: var(--opus-color-warning-ink); }
.opus-badge[data-tone="danger"] { --opus-badge-fill: var(--opus-color-danger-soft); --opus-badge-ink: var(--opus-color-danger-ink); }
</style>
