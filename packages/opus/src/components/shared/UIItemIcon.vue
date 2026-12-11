<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{ icon?: Component | undefined }>()
</script>

<template>
  <span v-if="icon" class="opus-item-icon" aria-hidden="true">
    <component :is="icon" focusable="false" />
  </span>
</template>

<style scoped>
.opus-item-icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  inline-size: var(--opus-icon-size, 1rem);
  block-size: var(--opus-icon-size, 1rem);
  vertical-align: -0.125em;
}

.opus-item-icon :deep(svg) {
  display: block;
  inline-size: 100%;
  block-size: 100%;
}
</style>
