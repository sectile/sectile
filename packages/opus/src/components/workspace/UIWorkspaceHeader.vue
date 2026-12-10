<script setup lang="ts">
import type { VNodeChild } from 'vue'

defineProps<{ title: string }>()
defineSlots<{ leading?(): VNodeChild; trailing?(): VNodeChild }>()
</script>

<template>
  <div class="ui-workspace-header">
    <div class="ui-workspace-header__leading">
      <strong class="ui-workspace-header__title">{{ title }}</strong>
      <slot name="leading" />
    </div>
    <div v-if="$slots['trailing']" class="ui-workspace-header__trailing"><slot name="trailing" /></div>
  </div>
</template>

<style scoped>
.ui-workspace-header,
.ui-workspace-header__leading,
.ui-workspace-header__trailing {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-xs) var(--ui-space-sm);
  min-inline-size: 0;
}

.ui-workspace-header {
  flex: 1 1 auto;
  justify-content: space-between;
  padding: var(--ui-space-sm) var(--ui-space-md);
}

.ui-workspace-header__title {
  font-size: var(--ui-font-size-body);
  overflow-wrap: anywhere;
}
</style>
