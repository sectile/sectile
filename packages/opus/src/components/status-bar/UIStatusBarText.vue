<script setup lang="ts">
import type { Component } from 'vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'

defineProps<{
  text: string
  label?: string
  icon?: Component
  tone?: 'neutral' | 'success' | 'warning' | 'danger'
}>()
</script>

<template>
  <span class="opus-status-bar-text" :data-tone="tone">
    <UIItemIcon v-if="icon" :icon="icon" />
    <span v-if="label" class="opus-status-bar-text__label">{{ label }} </span>
    <UIOverflowText :text="text" />
  </span>
</template>

<style scoped>
.opus-status-bar-text {
  display: inline-flex;
  min-inline-size: 0;
  max-inline-size: 100%;
  align-items: center;
  gap: var(--opus-space-xs);
}

.opus-status-bar-text[data-tone="success"] { color: var(--opus-color-success-ink); }
.opus-status-bar-text[data-tone="warning"] { color: var(--opus-color-warning-ink); }
.opus-status-bar-text[data-tone="danger"] { color: var(--opus-color-danger-ink); }

.opus-status-bar-text__label {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
