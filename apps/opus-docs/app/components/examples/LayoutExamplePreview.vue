<script setup lang="ts">
defineProps<{ compact?: boolean }>();
</script>

<template>
  <div class="layout-example-preview" :class="{ 'layout-example-preview--compact': compact }">
    <slot />
  </div>
</template>

<style scoped>
.layout-example-preview {
  --layout-example-height: max(var(--layout-example-min-height, 36rem), 56.25cqi);
  --ui-dashboard-height: var(--layout-example-height);
  --ui-workspace-height: var(--layout-example-height);
  --ui-workspace-mobile-stage-height: 24rem;

  container-type: inline-size;
  inline-size: 100%;
  min-inline-size: 0;
}

.layout-example-preview--compact { --layout-example-min-height: 24rem; }

.layout-example-preview :deep(.ui-button[data-variant="ghost"][aria-pressed="true"]) {
  --ui-button-pressed: transparent;
  --ui-button-ink: var(--ui-color-accent);
}
</style>
