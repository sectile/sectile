<script setup lang="ts">
import type { Component } from "vue";
import { attributeVariants, defineRecipe } from "../shared/recipe.variants";
import UIItemIcon from "../shared/UIItemIcon.vue";
import UIOverflowText from "../overflow-text/UIOverflowText.vue";

withDefaults(defineProps<{
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  dot?: boolean;
  icon?: Component;
}>(), { tone: "neutral" });

const badgeRecipe = defineRecipe({
  slots: { root: { class: "ui-badge" } },
  variants: { tone: attributeVariants("root", ["data-tone"], ["neutral", "accent", "success", "warning", "danger"]) },
  defaults: { tone: "neutral" },
});
</script>

<template>
  <span v-bind="badgeRecipe({ tone }).root">
    <UIItemIcon v-if="icon" class="ui-badge__icon" :icon="icon" />
    <span v-else-if="dot" class="ui-badge__dot" aria-hidden="true" />
    <UIOverflowText v-if="$slots.default" class="ui-badge__label" trigger="parent"><slot /></UIOverflowText>
  </span>
</template>

<style scoped>
.ui-badge {
  --ui-badge-color: var(--ui-color-text-muted);

  display: inline-flex;
  box-sizing: border-box;
  block-size: calc(1lh + 2 * var(--ui-space-2xs));
  min-inline-size: 0;
  max-inline-size: 100%;
  align-items: center;
  gap: var(--ui-space-xs);
  padding: var(--ui-space-2xs) var(--ui-space-sm);
  border-radius: var(--ui-radius-sm);
  background: color-mix(in srgb, var(--ui-badge-color) 10%, var(--ui-color-surface));
  color: var(--ui-badge-color);
  font-size: var(--ui-font-size-metadata);
  font-weight: 600;
  line-height: var(--ui-line-height-body);
  transition: background-color var(--ui-motion-fast) var(--ui-ease-out),
    color var(--ui-motion-fast) var(--ui-ease-out);
}

.ui-badge__icon {
  --ui-icon-size: min(1rem, 1lh);

  overflow: hidden;
}

.ui-badge__icon :deep(svg) {
  max-inline-size: var(--ui-icon-size);
  max-block-size: var(--ui-icon-size);
}

.ui-badge__label {
  max-block-size: 1lh;
}

.ui-badge__label:has(.ui-overflow-text__track:empty) {
  display: none;
}

.ui-badge__dot {
  flex: 0 0 0.375rem;
  block-size: 0.375rem;
  border-radius: 50%;
  background: currentColor;
}

.ui-badge[data-tone="accent"] { --ui-badge-color: var(--ui-color-accent); }
.ui-badge[data-tone="success"] { --ui-badge-color: var(--ui-color-success); }
.ui-badge[data-tone="warning"] { --ui-badge-color: var(--ui-color-warning); }
.ui-badge[data-tone="danger"] { --ui-badge-color: var(--ui-color-danger); }
</style>
