<script setup lang="ts">
defineProps<{ block?: boolean; size?: 'sm' | 'lg' }>()
</script>

<template>
  <span
    class="wireframe-placeholder"
    :class="{ 'wireframe-placeholder--block': block }"
    :data-size="block ? size : undefined"
    aria-hidden="true"
  />
</template>

<style scoped>
.wireframe-placeholder {
  display: block;
  box-sizing: border-box;
  inline-size: var(--wireframe-inline-size, 100%);
  block-size: var(--wireframe-line-height, 0.375rem);
  max-inline-size: 100%;
  border-radius: var(--opus-radius-full);
  background: var(--opus-color-divider);
}

.wireframe-placeholder--block {
  block-size: auto;
  aspect-ratio: 16 / 9;
  border: 1px solid var(--opus-color-divider);
  /* Inside a card, follow the card's inner corner. */
  border-radius: var(--opus-card-inner-radius, var(--opus-radius-sm));
  background-color: var(--opus-color-surface-muted);
  background-image: repeating-linear-gradient(
    135deg,
    transparent 0 10px,
    color-mix(in srgb, var(--opus-color-divider) 70%, transparent) 10px 11px
  );
}

.wireframe-placeholder--block[data-size="sm"] {
  inline-size: var(--wireframe-inline-size, min(12rem, 60vi));
  block-size: min(5rem, 25dvh);
  aspect-ratio: auto;
}

.wireframe-placeholder--block[data-size="lg"] {
  block-size: clamp(7rem, 27dvh, 14rem);
  max-block-size: 100%;
  aspect-ratio: auto;
}
</style>
