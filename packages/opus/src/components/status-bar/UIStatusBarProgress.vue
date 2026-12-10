<script setup lang="ts">
import UIProgress from '../progress/UIProgress.vue'

defineProps<{
  label: string
  value: number | null
  max?: number
}>()
</script>

<template>
  <UIProgress class="ui-status-bar-progress" :label="label" :value="value" v-bind="max === undefined ? {} : { max }">
    <template #value="{ percentage }">
      <span class="ui-status-bar-progress__label">{{ label }}</span>
      <span v-if="percentage !== null" class="ui-status-bar-progress__value">{{ Math.round(percentage) }}%</span>
    </template>
  </UIProgress>
</template>

<style scoped>
.ui-status-bar-progress {
  --ui-progress-height: 0.2rem;

  display: grid;
  gap: var(--ui-space-2xs);
  inline-size: 10rem;
  min-inline-size: 0;
  max-inline-size: 100%;
  font-variant-numeric: tabular-nums;
}

.ui-status-bar-progress :deep(.ui-progress__value) {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--ui-space-xs);
  min-inline-size: 0;
  margin: 0;
  font-size: var(--ui-font-size-metadata);
}

.ui-status-bar-progress__label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-status-bar-progress__value { flex: none; }
</style>
