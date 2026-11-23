<script setup lang="ts">
import type { Component } from "vue";
import UIItemIcon from "./UIItemIcon.vue";

withDefaults(defineProps<{
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  dot?: boolean;
  icon?: Component;
}>(), { tone: "neutral" });
</script>

<template>
  <span class="ui-badge" :data-tone="tone">
    <UIItemIcon v-if="icon" :icon="icon" />
    <span v-else-if="dot" class="ui-badge__dot" aria-hidden="true" />
    <slot />
  </span>
</template>

<style scoped>
.ui-badge {
  --ui-badge-color: var(--ui-color-text-muted);

  display: inline-flex;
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
