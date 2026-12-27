<script setup lang="ts">
import type { VNodeChild } from 'vue'

defineProps<{ title: string }>()
defineSlots<{ default(): VNodeChild }>()
</script>

<template>
  <section class="opus-workspace-inspector-section">
    <h3>{{ title }}</h3>
    <slot />
  </section>
</template>

<style scoped>
.opus-workspace-inspector-section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.opus-workspace-inspector-section h3 {
  margin: 0;
  font-size: var(--opus-font-size-body);
  font-weight: var(--opus-font-weight-semibold);
  overflow-wrap: anywhere;
}
</style>
