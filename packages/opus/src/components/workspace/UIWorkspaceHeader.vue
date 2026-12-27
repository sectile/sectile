<script setup lang="ts">
import type { VNodeChild } from 'vue'

defineProps<{ title: string }>()
defineSlots<{ leading?(): VNodeChild; trailing?(): VNodeChild }>()
</script>

<template>
  <div class="opus-workspace-header">
    <div class="opus-workspace-header__leading">
      <strong class="opus-workspace-header__title">{{ title }}</strong>
      <slot name="leading" />
    </div>
    <div v-if="$slots['trailing']" class="opus-workspace-header__trailing"><slot name="trailing" /></div>
  </div>
</template>

<style scoped>
.opus-workspace-header,
.opus-workspace-header__leading,
.opus-workspace-header__trailing {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs) var(--opus-space-sm);
  min-inline-size: 0;
}

.opus-workspace-header {
  flex: 1 1 auto;
  justify-content: space-between;
  padding: var(--opus-space-sm) var(--opus-space-md);
}

.opus-workspace-header__title {
  font-size: var(--opus-font-size-body);
  font-weight: var(--opus-font-weight-semibold);
  overflow-wrap: anywhere;
}
</style>
