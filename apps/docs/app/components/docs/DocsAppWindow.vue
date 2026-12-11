<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <div class="docs-app-window-stage">
    <div class="docs-app-window" role="region" :aria-label="label" tabindex="0">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.docs-app-window-stage {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  min-block-size: 0;
  min-inline-size: 0;
  padding: clamp(var(--opus-space-sm), 3vmin, var(--opus-space-2xl));
  background: var(--playground-shell-surface);
}

.docs-app-window {
  container-type: size;
  box-sizing: border-box;
  inline-size: min(100%, 88rem);
  block-size: min(100%, 54rem);
  overflow: auto;
  overscroll-behavior: contain;
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface);
  box-shadow: var(--opus-shadow-elevated);
}

.docs-app-window:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: calc(-1 * var(--opus-focus-ring-width));
}
</style>
