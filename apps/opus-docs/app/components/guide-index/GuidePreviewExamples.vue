<template>
  <div class="guide-preview-examples">
    <slot />
  </div>
</template>

<style scoped>
.guide-preview-examples {
  display: grid;
  gap: var(--ui-space-sm);
  inline-size: min(100%, 24rem);
  min-inline-size: 0;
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
</style>
