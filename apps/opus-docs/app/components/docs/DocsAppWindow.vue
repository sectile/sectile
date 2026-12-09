<script setup lang="ts">
defineProps<{ label: string }>();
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
  padding: clamp(var(--ui-space-sm), 3vmin, var(--ui-space-2xl));
  background: var(--playground-shell-surface);
}

.docs-app-window {
  container-type: size;
  box-sizing: border-box;
  inline-size: min(100%, 88rem);
  block-size: min(100%, 54rem);
  overflow: auto;
  overscroll-behavior: contain;
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
}

.docs-app-window:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: calc(-1 * var(--ui-focus-ring-width));
}
</style>
