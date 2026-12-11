<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ label: string }>()
const labelId = useId()
</script>

<template>
  <div class="internal-example-control">
    <span :id="labelId">{{ label }}</span>
    <slot :label-id="labelId" />
  </div>
</template>

<style scoped>
.internal-example-control {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
  max-inline-size: 100%;
}

.internal-example-control > span {
  flex: none;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  font-weight: 600;
}

.internal-example-control :slotted(*) {
  max-inline-size: 100%;
  min-inline-size: 0;
}
</style>
