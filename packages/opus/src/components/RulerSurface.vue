<script setup lang="ts">
import { Minus, Plus, Scan } from "@lucide/vue";
import { computed, useId, useTemplateRef } from "vue";
import UIButton from "./button/UIButton.vue";
import { useTemporalDisplay } from "./catalog/temporal-display";
import RulerAxis from "./RulerAxis.vue";
import { rulerSpacing, type RulerAxisProps, type RulerSurfaceProps, type RulerView } from "./ruler-options";
import { useRulerView } from "./ruler-view";

const props = defineProps<RulerSurfaceProps>();
const unitId = useId();
const view = defineModel<RulerView | null>("view", { required: true });
defineSlots<{ default?(): unknown }>();

const area = useTemplateRef<HTMLDivElement>("area");
const { size, ready, scale, zoom, limits, sheet, origin, panning, fit, zoomBy, wheel } = useRulerView(area, props, view);
defineExpose({ fit, zoomBy });

const { locale } = useTemporalDisplay();
const labels = computed(() => locale.value.startsWith("ko")
  ? { x: "가로 눈금", y: "세로 눈금", area: "작업 영역", controls: "배율 조작", zoomOut: "축소", zoomIn: "확대", fit: "작업 영역에 맞춤" }
  : { x: "Horizontal ruler", y: "Vertical ruler", area: "Work area", controls: "Zoom controls", zoomOut: "Zoom out", zoomIn: "Zoom in", fit: "Fit to view" });
const xAxis = computed(() => ({
  label: labels.value.x, ...props.x, end: (props.x?.start ?? 0) + props.width,
}));
const yAxis = computed(() => ({
  label: labels.value.y, ...props.y, end: (props.y?.start ?? 0) + props.height,
}));
const aspectRatio = computed(() => {
  const ratio = props.width / props.height;
  return props.width > 0 && props.height > 0 && ratio > 0 && Number.isFinite(ratio) ? ratio : 1;
});

function projectAxis(axis: RulerAxisProps, length: number, origin: number, pixelsPerUnit: number) {
  const axisStart = axis.start ?? 0;
  const { step, majorEvery } = rulerSpacing(pixelsPerUnit, axis);
  const interval = step * majorEvery;
  if (length <= 0 || pixelsPerUnit <= 0 || interval <= 0
    || ![origin, axisStart, interval, pixelsPerUnit].every(Number.isFinite)) return;

  // Align the visible segment to the axis's major marks so panning keeps their phase.
  const first = Math.floor(-origin / pixelsPerUnit / interval) * interval;
  const start = axisStart + first;
  const end = axisStart + (length - origin) / pixelsPerUnit;
  const offset = origin + first * pixelsPerUnit;
  if (end <= start || ![start, end, offset, length - offset].every(Number.isFinite)) return;

  return {
    axis: { ...axis, start, end, step, majorEvery },
    style: {
      "--ui-ruler-frame-axis-offset": `${offset}px`,
      "--ui-ruler-frame-axis-length": `${length - offset}px`,
    },
  };
}

const projected = computed(() => props.interactive && ready.value);
const horizontal = computed(() => projected.value
  ? projectAxis(xAxis.value, size.value.width, origin.value.x, scale.value)
  : { axis: xAxis.value, style: undefined });
const vertical = computed(() => projected.value
  ? projectAxis(yAxis.value, size.value.height, origin.value.y, scale.value)
  : { axis: yAxis.value, style: undefined });

const sheetStyle = computed(() => {
  if (!projected.value) return;
  const { x, y } = origin.value;
  const style = {
    "--ui-ruler-sheet-x": `${x}px`,
    "--ui-ruler-sheet-y": `${y}px`,
    "--ui-ruler-sheet-width": `${sheet.value.width}px`,
    "--ui-ruler-sheet-height": `${sheet.value.height}px`,
  };
  if (!props.grid) return style;

  const xSpacing = rulerSpacing(scale.value, xAxis.value);
  const ySpacing = rulerSpacing(scale.value, yAxis.value);
  const gapX = xSpacing.step * scale.value;
  const gapY = ySpacing.step * scale.value;
  return {
    ...style,
    "--ui-ruler-grid-size": `${gapX}px ${gapY}px`,
    "--ui-ruler-grid-major-size": `${gapX * xSpacing.majorEvery}px ${gapY * ySpacing.majorEvery}px`,
  };
});
</script>

<template>
  <div class="ui-ruler-frame" :data-fill="fill || undefined" :data-hide-rulers="!showRulers || undefined" :data-interactive="interactive || undefined"
    :style="{ '--ui-ruler-frame-aspect-ratio': aspectRatio }">
    <template v-if="showRulers">
      <div :id="unit ? unitId : undefined" class="ui-ruler-frame__corner" aria-hidden="true">{{ unit }}</div>
      <div class="ui-ruler-frame__rail ui-ruler-frame__rail--horizontal">
        <RulerAxis v-if="horizontal" v-bind="horizontal.axis" class="ui-ruler-frame__axis"
          :aria-describedby="unit && horizontal.axis.label ? unitId : undefined"
          :style="horizontal.style" :clip-labels="projected" :dir="interactive ? 'ltr' : undefined" />
      </div>
      <div class="ui-ruler-frame__rail ui-ruler-frame__rail--vertical">
        <RulerAxis v-if="vertical" v-bind="vertical.axis" class="ui-ruler-frame__axis"
          :aria-describedby="unit && vertical.axis.label ? unitId : undefined"
          :style="vertical.style" :clip-labels="projected" orientation="vertical" />
      </div>
    </template>
    <div ref="area" class="ui-ruler-frame__area" :role="interactive ? 'region' : undefined"
      :aria-label="interactive ? label ?? labels.area : undefined" :tabindex="interactive ? 0 : undefined"
      :aria-describedby="interactive && showRulers && unit ? unitId : undefined"
      :aria-keyshortcuts="interactive ? 'ArrowLeft ArrowRight ArrowUp ArrowDown Home' : undefined"
      :data-panning="panning || undefined" @wheel="wheel">
      <div class="ui-ruler-frame__sheet" :data-grid="grid && projected || undefined" :style="sheetStyle"><slot /></div>
    </div>
    <div v-if="interactive && controls" class="ui-ruler-frame__controls" role="group" :aria-label="labels.controls">
      <UIButton :icon="Minus" :label="labels.zoomOut" :title="labels.zoomOut" size="sm" variant="ghost"
        :disabled="zoom <= limits.min" @click="zoomBy(-25)" />
      <span class="ui-ruler-frame__zoom">{{ Math.round(zoom) }}%</span>
      <UIButton :icon="Plus" :label="labels.zoomIn" :title="labels.zoomIn" size="sm" variant="ghost"
        :disabled="zoom >= limits.max" @click="zoomBy(25)" />
      <UIButton :icon="Scan" :label="labels.fit" :title="labels.fit" size="sm" variant="ghost" @click="fit" />
    </div>
  </div>
</template>

<style scoped>
.ui-ruler-frame {
  --ui-ruler-frame-gutter: var(--ui-ruler-size, 1.5rem);

  display: grid;
  grid-template: var(--ui-ruler-frame-gutter) minmax(0, 1fr) auto / var(--ui-ruler-frame-gutter) minmax(0, 1fr);
  box-sizing: border-box;
  inline-size: min(100%, 30rem);
  min-inline-size: 0;
  min-block-size: 0;
  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
}

.ui-ruler-frame[data-hide-rulers] { --ui-ruler-frame-gutter: 0px; }

.ui-ruler-frame[data-fill] {
  inline-size: 100%;
  block-size: 100%;
  border: 0;
  border-radius: 0;
}

.ui-ruler-frame__corner,
.ui-ruler-frame__rail {
  position: relative;
  min-inline-size: 0;
  min-block-size: 0;
  overflow: clip;
  background: var(--ui-color-surface-muted);
}

.ui-ruler-frame__corner {
  display: grid;
  grid-area: 1 / 1;
  place-items: center;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-ruler-font-size, calc(var(--ui-font-size-caption) / 1.2));
  line-height: 1;
}

.ui-ruler-frame__rail--horizontal {
  grid-area: 1 / 2;
  box-shadow: inset 0 -1px var(--ui-color-divider);
}

.ui-ruler-frame__rail--vertical {
  grid-area: 2 / 1;
  box-shadow: inset -1px 0 var(--ui-color-divider);
}

.ui-ruler-frame__rail--vertical:dir(rtl) { box-shadow: inset 1px 0 var(--ui-color-divider); }

.ui-ruler-frame__axis { position: absolute; }

.ui-ruler-frame__rail--horizontal > .ui-ruler-frame__axis {
  inset-block-end: 0;
  inset-inline-start: var(--ui-ruler-frame-axis-offset, 0px);
  inline-size: var(--ui-ruler-frame-axis-length, 100%);
  block-size: 100%;
}

.ui-ruler-frame[data-interactive] > .ui-ruler-frame__rail--horizontal > .ui-ruler-frame__axis {
  inset-inline-start: auto;
  left: var(--ui-ruler-frame-axis-offset, 0px);
}

.ui-ruler-frame__rail--vertical > .ui-ruler-frame__axis {
  inset-block-start: var(--ui-ruler-frame-axis-offset, 0px);
  inset-inline: 0;
  inline-size: 100%;
  block-size: var(--ui-ruler-frame-axis-length, 100%);
}

.ui-ruler-frame__area {
  position: relative;
  grid-area: 2 / 2;
  min-inline-size: 0;
  min-block-size: 0;
  aspect-ratio: var(--ui-ruler-frame-aspect-ratio);
  overflow: clip;
  background: var(--ui-color-surface);
}

.ui-ruler-frame[data-fill] > .ui-ruler-frame__area {
  aspect-ratio: auto;
  background: transparent;
}

.ui-ruler-frame[data-interactive] > .ui-ruler-frame__area {
  touch-action: none;
  user-select: none;
  cursor: grab;
}

.ui-ruler-frame[data-interactive]:not([data-fill]) > .ui-ruler-frame__area { background: var(--ui-color-surface-muted); }
.ui-ruler-frame[data-interactive] > .ui-ruler-frame__area[data-panning] { cursor: grabbing; }

.ui-ruler-frame__area:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: calc(-1 * var(--ui-focus-ring-width));
}

.ui-ruler-frame__sheet {
  position: relative;
  display: grid;
  inline-size: 100%;
  block-size: 100%;
  place-items: center;
}

.ui-ruler-frame[data-interactive] > .ui-ruler-frame__area > .ui-ruler-frame__sheet {
  position: absolute;
  top: var(--ui-ruler-sheet-y, 0px);
  left: var(--ui-ruler-sheet-x, 0px);
  inline-size: var(--ui-ruler-sheet-width, 100%);
  block-size: var(--ui-ruler-sheet-height, 100%);
  border-radius: var(--ui-radius-2xs);
  outline: 1px solid var(--ui-color-divider);
  background-color: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
}

.ui-ruler-frame__sheet[data-grid] {
  --ui-ruler-grid-fine-color: color-mix(in srgb, var(--ui-color-divider) 55%, transparent);

  background-image: linear-gradient(to right, var(--ui-color-divider) 1px, transparent 1px),
    linear-gradient(to bottom, var(--ui-color-divider) 1px, transparent 1px),
    linear-gradient(to right, var(--ui-ruler-grid-fine-color) 1px, transparent 1px),
    linear-gradient(to bottom, var(--ui-ruler-grid-fine-color) 1px, transparent 1px);
  background-size: var(--ui-ruler-grid-major-size), var(--ui-ruler-grid-major-size),
    var(--ui-ruler-grid-size), var(--ui-ruler-grid-size);
}

.ui-ruler-frame__controls {
  display: flex;
  grid-area: 3 / 1 / 4 / -1;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-2xs);
  padding: var(--ui-space-2xs) var(--ui-space-xs);
  border-block-start: 1px solid var(--ui-color-divider);
  background: var(--ui-color-surface);
}

.ui-ruler-frame__zoom {
  min-inline-size: 4ch;
  text-align: center;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-caption);
  font-variant-numeric: tabular-nums;
}
</style>
