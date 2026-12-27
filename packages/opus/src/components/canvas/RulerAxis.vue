<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { useRulerLabels } from './ruler-labels'
import { ascendingRange, rulerSpacing, rulerTicks, type RulerProps } from './ruler-options'
import { useElementSize } from '../headless/element-size'

const props = withDefaults(defineProps<Omit<RulerProps, 'unit'> & { clipLabels?: boolean }>(), {
  start: 0,
  orientation: 'horizontal',
})

const rulerRecipe = defineRecipe({
  slots: { root: { class: 'opus-ruler' } },
  variants: { axis: attributeVariants('root', ['data-orientation'], ['horizontal', 'vertical']) },
})

const root = useTemplateRef<HTMLDivElement>('root')
const size = useElementSize(root, () => props.step === undefined)
const range = computed(() => ascendingRange(props))
const step = computed(() => {
  if (props.step !== undefined) return props.step
  const length = props.orientation === 'vertical' ? size.value.height : size.value.width
  return rulerSpacing(length / (range.value.end - range.value.start), props).step
})

const ticks = computed(() => rulerTicks({ ...props, ...range.value, step: step.value }).map(tick => ({
  ...tick,
  position: `${tick.position * 100}%`,
  // The label of a mark at an edge of the ruler stays inside it.
  edge: props.clipLabels || !tick.edge ? undefined : (tick.edge === 'end') === range.value.reverse ? 'start' : 'end',
})))
const hiddenLabels = useRulerLabels(root, ticks, () => props.orientation, () => props.clipLabels === true)
</script>

<template>
  <div ref="root" v-bind="rulerRecipe({ axis: orientation }).root" :role="label ? 'img' : undefined" :aria-label="label" :aria-hidden="!label || undefined">
    <span v-for="tick in ticks" :key="tick.position" class="opus-ruler__tick" :data-major="tick.major || undefined" :data-edge="tick.edge"
      :style="{ '--opus-ruler-position': tick.position }" aria-hidden="true">
      <span v-if="tick.label" class="opus-ruler__label" :data-ruler-label="tick.position"
        :data-priority="tick.edge || tick.value === 0 ? 1 : undefined" :data-hidden="hiddenLabels.has(tick.position) || undefined">
        <span>{{ tick.label }}</span>
      </span>
    </span>
  </div>
</template>

<style scoped>
.opus-ruler {
  position: relative;
  box-sizing: border-box;
  min-inline-size: 0;
  min-block-size: 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-ruler-font-size, calc(var(--opus-font-size-caption) / 1.2));
  font-variant-numeric: tabular-nums;
  line-height: 1;
  user-select: none;
  pointer-events: none;
}

.opus-ruler[data-orientation="horizontal"] {
  inline-size: 100%;
  min-block-size: var(--opus-ruler-size, var(--opus-control-height-xs));
}

.opus-ruler[data-orientation="vertical"] {
  inline-size: var(--opus-ruler-size, var(--opus-control-height-xs));
  aspect-ratio: 1 / 8;
}

.opus-ruler__tick {
  --opus-ruler-mark-size: var(--opus-space-xs);

  position: absolute;
  background: var(--opus-color-border-strong);
}

.opus-ruler__tick[data-major] { --opus-ruler-mark-size: var(--opus-space-sm); }

.opus-ruler[data-orientation="horizontal"] .opus-ruler__tick {
  inset-inline-start: clamp(0px, calc(var(--opus-ruler-position) - 0.5px), calc(100% - 1px));
  inset-block-end: 0;
  inline-size: 1px;
  block-size: var(--opus-ruler-mark-size);
}

.opus-ruler[data-orientation="vertical"] .opus-ruler__tick {
  inset-inline-end: 0;
  inset-block-start: clamp(0px, calc(var(--opus-ruler-position) - 0.5px), calc(100% - 1px));
  inline-size: var(--opus-ruler-mark-size);
  block-size: 1px;
}

.opus-ruler__label { position: absolute; white-space: nowrap; }
.opus-ruler__label[data-hidden] { visibility: hidden; }

.opus-ruler[data-orientation="horizontal"] .opus-ruler__label {
  inset-block-end: calc(100% + var(--opus-space-2xs));
  left: 50%;
  translate: -50% 0;
}

.opus-ruler[data-orientation="vertical"] .opus-ruler__label {
  top: 50%;
  inset-inline-end: calc(100% + var(--opus-space-2xs));
  translate: 0 -50%;
}

.opus-ruler[data-orientation="vertical"] .opus-ruler__label > span {
  display: block;
  writing-mode: sideways-lr;
}

.opus-ruler[data-orientation="horizontal"] .opus-ruler__tick[data-edge] .opus-ruler__label {
  left: auto;
  translate: none;
}

.opus-ruler[data-orientation="horizontal"] .opus-ruler__tick[data-edge="start"] .opus-ruler__label { inset-inline-start: 0; }
.opus-ruler[data-orientation="horizontal"] .opus-ruler__tick[data-edge="end"] .opus-ruler__label { inset-inline-end: 0; }

.opus-ruler[data-orientation="vertical"] .opus-ruler__tick[data-edge] .opus-ruler__label { translate: none; }
.opus-ruler[data-orientation="vertical"] .opus-ruler__tick[data-edge="start"] .opus-ruler__label { top: 0; }
.opus-ruler[data-orientation="vertical"] .opus-ruler__tick[data-edge="end"] .opus-ruler__label { top: auto; bottom: 0; }
</style>
