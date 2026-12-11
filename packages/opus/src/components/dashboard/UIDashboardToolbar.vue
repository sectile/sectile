<script setup lang="ts">
defineProps<{ label?: string }>()
</script>

<template>
  <div
    class="opus-dashboard-toolbar"
    :role="label ? 'group' : undefined"
    :aria-label="label"
  >
    <div class="opus-dashboard-toolbar__controls">
      <slot />
    </div>
    <div v-if="$slots['trailing']" class="opus-dashboard-toolbar__controls opus-dashboard-toolbar__trailing">
      <slot name="trailing" />
    </div>
  </div>
</template>

<style scoped>
.opus-dashboard-toolbar {
  padding: var(--opus-space-sm) var(--opus-dashboard-bar-padding-inline, var(--opus-space-xl));
  border-block-start: 1px solid var(--opus-color-divider);
  background: var(--opus-dashboard-toolbar-background, var(--opus-color-surface-muted));
}

.opus-dashboard-toolbar__controls {
  min-inline-size: 0;
}

.opus-dashboard-toolbar__trailing {
  margin-inline-start: auto;
}
</style>
