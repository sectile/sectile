<script setup lang="ts">
import { useId } from 'vue'
import RulerAxis from './RulerAxis.vue'
import type { RulerProps } from './ruler-options'

const { unit, ...axis } = defineProps<RulerProps>()
const unitId = useId()
</script>

<template>
  <div class="opus-ruler-scale" :data-orientation="axis.orientation">
    <span v-if="unit" :id="unitId" class="opus-ruler-scale__unit" :aria-hidden="!!axis.label || undefined">{{ unit }}</span>
    <RulerAxis v-bind="axis" :aria-describedby="unit && axis.label ? unitId : undefined" />
  </div>
</template>

<style scoped>
.opus-ruler-scale {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  inline-size: 100%;
  min-inline-size: 0;
  pointer-events: none;
  user-select: none;
}

.opus-ruler-scale[data-orientation="vertical"] { inline-size: var(--opus-ruler-size, var(--opus-control-height-xs)); }

.opus-ruler-scale__unit {
  justify-self: start;
  margin-block-end: var(--opus-space-2xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-ruler-font-size, calc(var(--opus-font-size-caption) / 1.2));
  line-height: 1;
  overflow-wrap: anywhere;
}
</style>
