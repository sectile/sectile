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

.layout-example-preview :deep(.ui-workspace) {
  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
}

.layout-example-preview :deep(.ui-dashboard) {
  --ui-dashboard-sidebar-width: min(12rem, 25cqi);
  --ui-dashboard-panel-padding: var(--ui-space-lg);
  --ui-dashboard-bar-padding-inline: var(--ui-space-lg);
  border-radius: var(--ui-radius-lg);
}

.layout-example-preview :deep(.ui-dashboard__primary) { display: grid; }

.layout-example-preview :deep(.ui-dashboard-panel) {
  display: flex;
  flex-direction: column;
}

.layout-example-preview :deep(.ui-dashboard-panel__body) { flex: 1; }

.layout-example-preview :deep(.ui-dashboard-nav-group__label) {
  position: absolute;
  clip-path: inset(50%);
}

.layout-example-preview :deep(.ui-dashboard-nav-item svg) {
  flex: none;
  inline-size: 1rem;
  block-size: 1rem;
}

@container ui-dashboard (inline-size > 42rem) {
  .layout-example-preview :deep(.ui-dashboard-sidebar__header) {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    min-block-size: var(--ui-dashboard-navbar-height, 3.5rem);
    padding: var(--ui-space-sm) calc(var(--ui-space-md) + var(--ui-control-padding-inline));
  }
}

.layout-example-preview :deep(.layout-preview-title) {
  --wireframe-inline-size: 8rem;
  --wireframe-line-height: 0.8125rem;
}

.layout-example-preview :deep(.dashboard-preview-nav-label) {
  --wireframe-inline-size: 6rem;
  --wireframe-line-height: 0.5625rem;
}

.layout-example-preview :deep(.ui-button[data-variant="ghost"][aria-pressed="true"]) {
  --ui-button-pressed: transparent;
  --ui-button-ink: var(--ui-color-accent);
}
</style>
