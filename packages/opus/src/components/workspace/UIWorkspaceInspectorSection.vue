<script setup lang="ts">
import type { VNodeChild } from "vue"

defineProps<{ title: string }>()
defineSlots<{ default(): VNodeChild }>()
</script>

<template>
  <section class="ui-workspace-inspector-section">
    <h3>{{ title }}</h3>
    <slot />
  </section>
</template>

<style scoped>
.ui-workspace-inspector-section {
  display: grid;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
}

.ui-workspace-inspector-section h3 {
  margin: 0;
  font-size: var(--ui-font-size-body-sm);
  overflow-wrap: anywhere;
}
</style>
