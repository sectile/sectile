<script setup lang="ts">
import { computed } from "vue";
import { attributeVariants, defineRecipe } from "./recipe-variants";

const props = withDefaults(defineProps<{
  start?: number;
  end: number;
  step?: number;
  majorEvery?: number;
  orientation?: "horizontal" | "vertical";
  label?: string;
  formatLabel?: (value: number) => string;
}>(), { start: 0, step: 5, majorEvery: 5, orientation: "horizontal" });

const rulerRecipe = defineRecipe({
  slots: { root: { class: "ui-ruler" } },
  variants: { axis: attributeVariants("root", ["data-orientation"], ["horizontal", "vertical"]) },
});

const ticks = computed(() => {
  const range = props.end - props.start;
  const steps = range / props.step;
  if (range <= 0 || props.step <= 0 || !Number.isFinite(steps)) return [];
  const intervals = Math.floor(steps + Number.EPSILON * Math.max(1, steps));

  const majorEvery = Number.isFinite(props.majorEvery) ? Math.max(1, Math.floor(props.majorEvery)) : 5;
  // Thin very dense scales by a multiple of the major interval.
  const stride = intervals > 500 ? majorEvery * Math.ceil(intervals / majorEvery / 500) : 1;
  return Array.from({ length: Math.floor(intervals / stride) + 1 }, (_, index) => {
    const offset = Math.min(range, index * stride * props.step);
    const value = Number((props.start + offset).toPrecision(12));
    const major = (index * stride) % majorEvery === 0;
    return {
      position: `${offset / range * 100}%`,
      major,
      label: major ? (props.formatLabel?.(value) ?? String(value)) : undefined,
    };
  });
});
</script>

<template>
  <div v-bind="rulerRecipe({ axis: orientation }).root" :role="label ? 'img' : undefined" :aria-label="label" :aria-hidden="!label || undefined">
    <span v-for="tick in ticks" :key="tick.position" class="ui-ruler__tick" :data-major="tick.major || undefined"
      :style="{ '--ui-ruler-position': tick.position }" aria-hidden="true">
      <span v-if="tick.label" class="ui-ruler__label">{{ tick.label }}</span>
    </span>
  </div>
</template>

<style scoped>
.ui-ruler {
  position: relative;
  box-sizing: border-box;
  min-inline-size: 0;
  min-block-size: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-ruler-font-size, calc(var(--ui-font-size-caption) / 1.2));
  font-variant-numeric: tabular-nums;
  line-height: 1;
  user-select: none;
  pointer-events: none;
}

.ui-ruler[data-orientation="horizontal"] { min-block-size: var(--ui-ruler-size, 1.5rem); }
.ui-ruler[data-orientation="vertical"] { min-inline-size: var(--ui-ruler-size, 1.5rem); }

.ui-ruler__tick {
  --ui-ruler-mark-size: var(--ui-space-xs);

  position: absolute;
  background: var(--ui-color-border-strong);
}

.ui-ruler__tick[data-major] { --ui-ruler-mark-size: var(--ui-space-sm); }

.ui-ruler[data-orientation="horizontal"] .ui-ruler__tick {
  inset-inline-start: calc(var(--ui-ruler-position) - 0.5px);
  inset-block-end: 0;
  inline-size: 1px;
  block-size: var(--ui-ruler-mark-size);
}

.ui-ruler[data-orientation="vertical"] .ui-ruler__tick {
  inset-inline-end: 0;
  inset-block-start: calc(var(--ui-ruler-position) - 0.5px);
  inline-size: var(--ui-ruler-mark-size);
  block-size: 1px;
}

.ui-ruler__label { position: absolute; white-space: nowrap; }

.ui-ruler[data-orientation="horizontal"] .ui-ruler__label {
  inset-block-end: calc(100% + var(--ui-space-2xs));
  left: 50%;
  translate: -50% 0;
}

.ui-ruler[data-orientation="vertical"] .ui-ruler__label {
  top: 50%;
  right: calc(100% + var(--ui-space-2xs));
  translate: 0 -50%;
  writing-mode: sideways-lr;
}

.ui-ruler[data-orientation="vertical"] .ui-ruler__label:dir(rtl) {
  right: auto;
  left: calc(100% + var(--ui-space-2xs));
}
</style>
