<script setup lang="ts">
defineProps<{ compact?: boolean }>()
</script>

<template>
  <div class="layout-example-preview" :class="{ 'layout-example-preview--compact': compact }">
    <slot />
  </div>
</template>

<style scoped>
.layout-example-preview {
  --layout-example-height: var(--layout-preview-height, max(var(--layout-example-min-height, 36rem), 56.25cqi));
  --opus-dashboard-height: var(--layout-example-height);
  --opus-workspace-height: var(--layout-example-height);

  container-type: inline-size;
  inline-size: 100%;
  min-inline-size: 0;
}

.layout-example-preview--compact { --layout-example-min-height: 24rem; }

.layout-example-preview :deep(.dashboard-project-layout:has(> .dashboard-project-layout__header)) {
  --opus-dashboard-height: calc(var(--layout-example-height) - var(--opus-dashboard-navbar-height, 3.5rem));
}
</style>
