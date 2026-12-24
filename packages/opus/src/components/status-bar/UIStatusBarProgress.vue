<script setup lang="ts">
import UIProgress from '../progress/UIProgress.vue'

defineProps<{
  label: string
  value: number | null
  max?: number
}>()
</script>

<template>
  <UIProgress class="opus-status-bar-progress" :label="label" :value="value" v-bind="max === undefined ? {} : { max }">
    <template #value="{ percentage }">
      <span class="opus-status-bar-progress__label">{{ label }}</span>
      <span v-if="percentage !== null" class="opus-status-bar-progress__value">{{ Math.round(percentage) }}%</span>
    </template>
  </UIProgress>
</template>

<style scoped>
.opus-status-bar-progress {
  --opus-progress-height: 0.2rem;

  display: grid;
  gap: var(--opus-space-2xs);
  inline-size: min(var(--opus-available-inline-size), 10rem);
  min-inline-size: 0;
  max-inline-size: 100%;
  contain: inline-size;
  contain-intrinsic-inline-size: 10rem;
  font-variant-numeric: tabular-nums;
}

.opus-status-bar-progress :deep(.opus-progress__value) {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
  margin: 0;
  font-size: var(--opus-font-size-metadata);
}

.opus-status-bar-progress__label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.opus-status-bar-progress__value { flex: none; }
</style>
