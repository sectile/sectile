<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import { attributeVariants, defineRecipe } from "../shared/recipe.variants";
import { useRulerLabels } from "./ruler.labels";
import { rulerSpacing, rulerTicks, type RulerProps } from "./ruler.options";
import { useElementSize } from "../headless/element.size";

const props = withDefaults(defineProps<Omit<RulerProps, "unit"> & { clipLabels?: boolean }>(), {
  start: 0,
  orientation: "horizontal",
});

const rulerRecipe = defineRecipe({
  slots: { root: { class: "ui-ruler" } },
  variants: { axis: attributeVariants("root", ["data-orientation"], ["horizontal", "vertical"]) },
});

const root = useTemplateRef<HTMLDivElement>("root");
const size = useElementSize(root, () => props.step === undefined);
const step = computed(() => {
  if (props.step !== undefined) return props.step;
  const length = props.orientation === "vertical" ? size.value.height : size.value.width;
  return rulerSpacing(length / (props.end - props.start), props).step;
});

const ticks = computed(() => rulerTicks({ ...props, step: step.value }).map(tick => ({
  ...tick,
  position: `${tick.position * 100}%`,
  edge: props.clipLabels ? undefined : tick.edge,
})));
const hiddenLabels = useRulerLabels(root, ticks, () => props.orientation, () => props.clipLabels === true);
</script>

<template>
  <div ref="root" v-bind="rulerRecipe({ axis: orientation }).root" :role="label ? 'img' : undefined" :aria-label="label" :aria-hidden="!label || undefined">
    <span v-for="tick in ticks" :key="tick.position" class="ui-ruler__tick" :data-major="tick.major || undefined" :data-edge="tick.edge"
      :style="{ '--ui-ruler-position': tick.position }" aria-hidden="true">
      <span v-if="tick.label" class="ui-ruler__label" :data-ruler-label="tick.position"
        :data-priority="tick.edge || tick.value === 0 ? 1 : undefined" :data-hidden="hiddenLabels.has(tick.position) || undefined">
        <span>{{ tick.label }}</span>
      </span>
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

.ui-ruler[data-orientation="horizontal"] {
  inline-size: 100%;
  min-block-size: var(--ui-ruler-size, 1.5rem);
}

.ui-ruler[data-orientation="vertical"] {
  inline-size: var(--ui-ruler-size, 1.5rem);
  aspect-ratio: 1 / 8;
}

.ui-ruler__tick {
  --ui-ruler-mark-size: var(--ui-space-xs);

  position: absolute;
  background: var(--ui-color-border-strong);
}

.ui-ruler__tick[data-major] { --ui-ruler-mark-size: var(--ui-space-sm); }

.ui-ruler[data-orientation="horizontal"] .ui-ruler__tick {
  inset-inline-start: clamp(0px, calc(var(--ui-ruler-position) - 0.5px), calc(100% - 1px));
  inset-block-end: 0;
  inline-size: 1px;
  block-size: var(--ui-ruler-mark-size);
}

.ui-ruler[data-orientation="vertical"] .ui-ruler__tick {
  inset-inline-end: 0;
  inset-block-start: clamp(0px, calc(var(--ui-ruler-position) - 0.5px), calc(100% - 1px));
  inline-size: var(--ui-ruler-mark-size);
  block-size: 1px;
}

.ui-ruler__label { position: absolute; white-space: nowrap; }
.ui-ruler__label[data-hidden] { visibility: hidden; }

.ui-ruler[data-orientation="horizontal"] .ui-ruler__label {
  inset-block-end: calc(100% + var(--ui-space-2xs));
  left: 50%;
  translate: -50% 0;
}

.ui-ruler[data-orientation="vertical"] .ui-ruler__label {
  top: 50%;
  inset-inline-end: calc(100% + var(--ui-space-2xs));
  translate: 0 -50%;
}

.ui-ruler[data-orientation="vertical"] .ui-ruler__label > span {
  display: block;
  writing-mode: sideways-lr;
}

.ui-ruler[data-orientation="horizontal"] .ui-ruler__tick[data-edge] .ui-ruler__label {
  left: auto;
  translate: none;
}

.ui-ruler[data-orientation="horizontal"] .ui-ruler__tick[data-edge="start"] .ui-ruler__label { inset-inline-start: 0; }
.ui-ruler[data-orientation="horizontal"] .ui-ruler__tick[data-edge="end"] .ui-ruler__label { inset-inline-end: 0; }

.ui-ruler[data-orientation="vertical"] .ui-ruler__tick[data-edge] .ui-ruler__label { translate: none; }
.ui-ruler[data-orientation="vertical"] .ui-ruler__tick[data-edge="start"] .ui-ruler__label { top: 0; }
.ui-ruler[data-orientation="vertical"] .ui-ruler__tick[data-edge="end"] .ui-ruler__label { top: auto; bottom: 0; }
</style>
