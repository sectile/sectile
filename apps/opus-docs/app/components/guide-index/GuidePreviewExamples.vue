<script setup lang="ts">
defineProps<{ fit?: boolean }>();
</script>

<template>
  <div class="guide-preview-examples" :class="{ 'guide-preview-examples--fit': fit }">
    <slot />
  </div>
</template>

<style scoped>
.guide-preview-examples {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--ui-space-sm);
  inline-size: min(100%, var(--guide-preview-inline-size, 24rem));
  min-inline-size: 0;
}

.guide-preview-examples--fit {
  grid-template-columns: minmax(0, max-content);
  justify-content: center;
}

.guide-preview-examples :deep(.guide-preview-example) {
  display: grid;
  gap: var(--ui-space-xs);
  min-inline-size: 0;
}

.guide-preview-examples :deep(.guide-preview-row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: var(--guide-preview-row-align, space-between);
  gap: var(--ui-space-xs) var(--ui-space-sm);
  min-inline-size: 0;
}

.guide-preview-examples :deep(.guide-preview-label) {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-weight: 600;
}

.guide-preview-examples :deep(.guide-preview-panel) {
  padding: var(--ui-space-md);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}
</style>
