<script setup lang="ts">
import { computed, useId, useTemplateRef } from "vue";
import RulerAxis from "./RulerAxis.vue";
import RulerGeometryView from "./RulerGeometryView.vue";
import RulerSurface from "./RulerSurface.vue";
import type { RulerAxisOptions, RulerAxisProps, RulerGeometry, RulerSurfaceProps, RulerView } from "./ruler-options";

type AxisOnly = {
  width?: never;
  height?: never;
  x?: never;
  y?: never;
  fill?: never;
  showRulers?: never;
  interactive?: never;
  controls?: never;
  grid?: never;
  pixelsPerUnit?: never;
  zoomLimits?: never;
  admitPointer?: never;
};

type SingleAxis = RulerAxisProps & AxisOnly & { geometry?: never };

type PairedAxes = RulerSurfaceProps & {
  geometry?: never;
  start?: never;
  end?: never;
  step?: never;
  majorEvery?: never;
  orientation?: never;
  formatLabel?: never;
};

type GeometricAxis = Omit<RulerAxisOptions, "start"> & AxisOnly & {
  geometry: RulerGeometry;
  start?: never;
  end?: never;
  orientation?: never;
};

type RulerProps = (SingleAxis | PairedAxes | GeometricAxis) & { unit?: string };

// Keep all ruler shapes visible in setup despite Vue's inferred Boolean defaults.
const props = withDefaults(defineProps<RulerProps>(), { showRulers: true, controls: true }) as Readonly<RulerProps>;
const view = defineModel<RulerView | null>("view", { default: null });
defineSlots<{ default?(): unknown }>();

const scaleUnit = computed(() => props.unit ?? (props.geometry?.type === "angle" ? "°" : undefined));
const unitId = useId();
const unitDescription = computed(() => props.label && scaleUnit.value ? unitId : undefined);
const surface = useTemplateRef("surface");
function fit() { surface.value?.fit(); }
function zoomBy(percentagePoints: number) { surface.value?.zoomBy(percentagePoints); }
defineExpose({ fit, zoomBy });
</script>

<template>
  <RulerSurface v-if="!geometry && width !== undefined && height !== undefined" ref="surface" v-model:view="view"
    :width="width" :height="height" :x="x" :y="y" :unit="scaleUnit" :label="label" :fill="fill"
    :show-rulers="showRulers" :interactive="interactive" :controls="controls" :grid="grid"
    :pixels-per-unit="pixelsPerUnit" :zoom-limits="zoomLimits" :admit-pointer="admitPointer">
    <slot />
  </RulerSurface>
  <div v-else-if="geometry || end !== undefined" class="ui-ruler-scale" :data-geometry="!!geometry || undefined"
    :data-orientation="geometry ? undefined : orientation ?? 'horizontal'">
    <span v-if="scaleUnit" :id="unitId" class="ui-ruler-scale__unit" :aria-hidden="!!unitDescription || undefined">{{ scaleUnit }}</span>
    <RulerGeometryView v-if="geometry" :geometry="geometry" :label="label" :aria-describedby="unitDescription"
      :step="step" :major-every="majorEvery" :format-label="formatLabel" />
    <RulerAxis v-else-if="end !== undefined" :start="start" :end="end" :step="step" :major-every="majorEvery"
      :orientation="orientation" :label="label" :aria-describedby="unitDescription" :format-label="formatLabel" />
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

.ui-ruler-scale[data-geometry] { inline-size: min(100%, 30rem); }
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
