<script setup lang="ts">
import { useId } from "vue";
import RulerAxis from "./RulerAxis.vue";
import type { RulerProps } from "./ruler-options";

const { unit, ...axis } = defineProps<RulerProps>();
const unitId = useId();
</script>

<template>
  <div class="ui-ruler-scale" :data-orientation="axis.orientation">
    <span v-if="unit" :id="unitId" class="ui-ruler-scale__unit" :aria-hidden="!!axis.label || undefined">{{ unit }}</span>
    <RulerAxis v-bind="axis" :aria-describedby="unit && axis.label ? unitId : undefined" />
  </div>
</template>

<style scoped>
.ui-ruler-scale {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  inline-size: 100%;
  min-inline-size: 0;
  pointer-events: none;
  user-select: none;
}

.ui-ruler-scale[data-orientation="vertical"] { inline-size: var(--ui-ruler-size, 1.5rem); }

.ui-ruler-scale__unit {
  justify-self: start;
  margin-block-end: var(--ui-space-2xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-ruler-font-size, calc(var(--ui-font-size-caption) / 1.2));
  line-height: 1;
  overflow-wrap: anywhere;
}
</style>
