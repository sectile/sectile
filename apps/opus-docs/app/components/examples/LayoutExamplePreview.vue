<script setup lang="ts">
defineProps<{ compact?: boolean; panels?: boolean }>();
</script>

<template>
  <div class="layout-example-preview"
    :class="{ 'layout-example-preview--compact': compact, 'layout-example-preview--panels': panels }">
    <slot />
  </div>
</template>

<style scoped>
.layout-example-preview {
  --layout-example-height: var(--layout-preview-height, max(var(--layout-example-min-height, 36rem), 56.25cqi));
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

.layout-example-preview--panels {
  --layout-preview-gap: var(--ui-space-sm);
  --layout-preview-panel-radius: var(--ui-radius-md);
  --layout-preview-panel-shadow: 0 1px 3px rgb(0 0 0 / 7%);
  --layout-preview-work-surface: color-mix(in srgb, var(--ui-color-surface-muted) 96%, var(--ui-color-accent));
}

.layout-example-preview--panels :deep(:is(.ui-workspace, .dashboard-project-layout)) {
  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-surface-muted);
}

.layout-example-preview--panels :deep(:is(.ui-workspace__header, .ui-workspace__status, .dashboard-project-layout__header)) {
  background: var(--ui-color-surface);
}

.layout-example-preview--panels :deep(:is(
  .ui-workspace__tools, .ui-workspace__stage, .ui-workspace__inspector,
  .dashboard-project-layout .ui-dashboard__sidebar, .dashboard-project-layout .ui-dashboard-panel
)) {
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--layout-preview-panel-radius);
  box-shadow: var(--layout-preview-panel-shadow);
}

.layout-example-preview--panels :deep(.ui-workspace) {
  --ui-workspace-stage-background: var(--layout-preview-work-surface);
}

.layout-example-preview--panels :deep(.ui-workspace__body) { padding: var(--layout-preview-gap); }

.layout-example-preview--panels :deep(:is(.ui-workspace__tools, .ui-workspace__inspector)) {
  background: var(--ui-color-surface);
}

@container ui-workspace (inline-size > 39rem) {
  .layout-example-preview--panels :deep(.ui-workspace__tools) { margin-inline-end: var(--layout-preview-gap); }
  .layout-example-preview--panels :deep(.ui-workspace__inspector) { margin-inline-start: var(--layout-preview-gap); }
}

@container ui-workspace (inline-size <= 39rem) {
  .layout-example-preview--panels :deep(.ui-workspace__body) { row-gap: var(--layout-preview-gap); }
}

.layout-example-preview--panels :deep(.dashboard-project-layout) {
  --ui-dashboard-height: calc(var(--layout-example-height) - var(--ui-dashboard-navbar-height, 3.5rem) - 2px);
  --ui-dashboard-panel-height: calc(var(--ui-dashboard-height) - 2 * var(--layout-preview-gap));
  --ui-dashboard-bar-padding-inline: var(--ui-space-md);
}

.layout-example-preview--panels :deep(.dashboard-project-layout__header) {
  border-block-end: 1px solid var(--ui-color-divider);
}

.layout-example-preview--panels :deep(.dashboard-project-layout > .ui-dashboard) {
  --ui-dashboard-background: var(--ui-color-surface-muted);
  --ui-dashboard-sidebar-width: min(9.5rem, 22cqi);
  --ui-dashboard-aside-width: minmax(12rem, 24%);

  border-radius: 0;
}

.layout-example-preview--panels :deep(.dashboard-project-layout .ui-dashboard__layout) {
  box-sizing: border-box;
  gap: var(--layout-preview-gap);
  padding: var(--layout-preview-gap);
}

.layout-example-preview--panels :deep(.dashboard-project-layout .ui-dashboard__sidebar) {
  --ui-dashboard-sidebar-background: var(--ui-color-surface);
  --ui-dashboard-sidebar-divider: transparent;
  --ui-dashboard-sidebar-height: var(--ui-dashboard-panel-height);

  overflow: clip;
}

.layout-example-preview--panels :deep(.dashboard-project-layout .ui-dashboard__content--split) { gap: var(--layout-preview-gap); }
.layout-example-preview--panels :deep(.dashboard-project-layout .ui-dashboard__aside) {
  --ui-dashboard-panel-padding: var(--ui-space-md);
  border: 0;
}
.layout-example-preview--panels :deep(.dashboard-project-layout .ui-dashboard-panel) { overflow: clip; }

.layout-example-preview--panels :deep(.dashboard-project-layout .ui-dashboard__primary .ui-dashboard-panel__body) {
  background: var(--layout-preview-work-surface);
}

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
</style>
