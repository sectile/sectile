<script setup lang="ts">
defineProps<{ block?: boolean }>();
</script>

<template>
  <span class="wireframe-placeholder" :class="{ 'wireframe-placeholder--block': block }" aria-hidden="true" />
</template>

<style scoped>
.wireframe-placeholder {
  display: block;
  box-sizing: border-box;
  inline-size: var(--wireframe-inline-size, 100%);
  block-size: var(--wireframe-line-height, 0.375rem);
  max-inline-size: 100%;
  border-radius: var(--ui-radius-full);
  background: var(--ui-color-divider);
}

.wireframe-placeholder--block {
  block-size: auto;
  aspect-ratio: 16 / 9;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface-muted);
}
</style>
