<script setup lang="ts">
import { Minus, Plus, Scan } from "@lucide/vue";
import { computed, useId, useTemplateRef } from "vue";
import UIIconButton from "../button/UIIconButton.vue";
import { useTemporalDisplay } from "../temporal/temporal-display";
import RulerAxis from "./RulerAxis.vue";
import type { CanvasViewportProps, CanvasViewportView } from "./canvas-viewport.contracts";
import { useCanvasViewportView } from "./canvas-viewport.view";
import { rulerSpacing, type RulerProps } from "./ruler-options";

const props = withDefaults(defineProps<CanvasViewportProps>(), { interactive: true, controls: true });
const unitId = useId();
const view = defineModel<CanvasViewportView | null>("view", { default: null });
defineSlots<{ default?(): unknown }>();

const area = useTemplateRef<HTMLDivElement>("area");
const { size, ready, scale, zoom, limits, sheet, origin, panning, fit, zoomBy, wheel } = useCanvasViewportView(area, props, view);
defineExpose({ fit, zoomBy });

const { locale } = useTemporalDisplay();
const labels = computed(() => locale.value.startsWith("ko")
  ? { x: "가로 눈금", y: "세로 눈금", area: "작업 영역", controls: "배율 조작", zoomOut: "축소", zoomIn: "확대", fit: "작업 영역에 맞춤" }
  : { x: "Horizontal ruler", y: "Vertical ruler", area: "Work area", controls: "Zoom controls", zoomOut: "Zoom out", zoomIn: "Zoom in", fit: "Fit to view" });
const showRulers = computed(() => !!props.rulers && props.rulers.visible !== false);
const unit = computed(() => props.rulers?.unit);
const xAxis = computed(() => ({
  label: labels.value.x, ...props.rulers?.x, end: (props.rulers?.x?.start ?? 0) + props.width,
}));
const yAxis = computed(() => ({
  label: labels.value.y, ...props.rulers?.y, end: (props.rulers?.y?.start ?? 0) + props.height,
}));
const xSpacing = computed(() => rulerSpacing(scale.value, xAxis.value));
const ySpacing = computed(() => rulerSpacing(scale.value, yAxis.value));
const aspectRatio = computed(() => {
  const ratio = props.width / props.height;
  return props.width > 0 && props.height > 0 && ratio > 0 && Number.isFinite(ratio) ? ratio : 1;
});

function projectAxis(axis: RulerProps, length: number, origin: number, spacing: ReturnType<typeof rulerSpacing>) {
  const axisStart = axis.start ?? 0;
  const pixelsPerUnit = scale.value;
  const { step, majorEvery } = spacing;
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
      "--ui-canvas-viewport-axis-offset": `${offset}px`,
      "--ui-canvas-viewport-axis-length": `${length - offset}px`,
    },
  };
}

const horizontal = computed(() => ready.value
  ? projectAxis(xAxis.value, size.value.width, origin.value.x, xSpacing.value)
  : { axis: xAxis.value, style: undefined });
const vertical = computed(() => ready.value
  ? projectAxis(yAxis.value, size.value.height, origin.value.y, ySpacing.value)
  : { axis: yAxis.value, style: undefined });

const sheetStyle = computed(() => {
  if (!ready.value) return;
  const { x, y } = origin.value;
  const style = {
    "--ui-canvas-viewport-sheet-x": `${x}px`,
    "--ui-canvas-viewport-sheet-y": `${y}px`,
    "--ui-canvas-viewport-sheet-width": `${sheet.value.width}px`,
    "--ui-canvas-viewport-sheet-height": `${sheet.value.height}px`,
  };
  if (!props.grid) return style;

  const gapX = xSpacing.value.step * scale.value;
  const gapY = ySpacing.value.step * scale.value;
  return {
    ...style,
    "--ui-canvas-viewport-grid-size": `${gapX}px ${gapY}px`,
    "--ui-canvas-viewport-grid-major-size": `${gapX * xSpacing.value.majorEvery}px ${gapY * ySpacing.value.majorEvery}px`,
  };
});
</script>

<template>
  <div class="ui-canvas-viewport" :data-fill="fill || undefined" :data-hide-rulers="!showRulers || undefined" :data-interactive="interactive || undefined"
    :data-projected="ready || undefined"
    :style="{ '--ui-canvas-viewport-aspect-ratio': aspectRatio }">
    <template v-if="showRulers">
      <div :id="unit ? unitId : undefined" class="ui-canvas-viewport__corner" aria-hidden="true">{{ unit }}</div>
      <div class="ui-canvas-viewport__rail ui-canvas-viewport__rail--horizontal">
        <RulerAxis v-if="horizontal" v-bind="horizontal.axis" class="ui-canvas-viewport__axis"
          :aria-describedby="unit && horizontal.axis.label ? unitId : undefined"
          :style="horizontal.style" :clip-labels="ready" dir="ltr" />
      </div>
      <div class="ui-canvas-viewport__rail ui-canvas-viewport__rail--vertical">
        <RulerAxis v-if="vertical" v-bind="vertical.axis" class="ui-canvas-viewport__axis"
          :aria-describedby="unit && vertical.axis.label ? unitId : undefined"
          :style="vertical.style" :clip-labels="ready" orientation="vertical" />
      </div>
    </template>
    <div ref="area" class="ui-canvas-viewport__area" :role="interactive || label ? 'region' : undefined"
      :aria-label="label ?? (interactive ? labels.area : undefined)" :tabindex="interactive ? 0 : undefined"
      :aria-describedby="(interactive || label) && showRulers && unit ? unitId : undefined"
      :aria-keyshortcuts="interactive ? 'ArrowLeft ArrowRight ArrowUp ArrowDown Home' : undefined"
      :data-panning="panning || undefined" @wheel="wheel">
      <div class="ui-canvas-viewport__sheet" :data-grid="grid && ready || undefined" :style="sheetStyle"><slot /></div>
    </div>
    <div v-if="interactive && controls" class="ui-canvas-viewport__controls" role="group" :aria-label="labels.controls">
      <UIIconButton shape="circle" :icon="Minus" :label="labels.zoomOut" :title="labels.zoomOut" size="sm" variant="ghost"
        :disabled="zoom <= limits.min" @click="zoomBy(-25)" />
      <span class="ui-canvas-viewport__zoom">{{ Math.round(zoom) }}%</span>
      <UIIconButton shape="circle" :icon="Plus" :label="labels.zoomIn" :title="labels.zoomIn" size="sm" variant="ghost"
        :disabled="zoom >= limits.max" @click="zoomBy(25)" />
      <UIIconButton shape="circle" :icon="Scan" :label="labels.fit" :title="labels.fit" size="sm" variant="ghost" @click="fit" />
    </div>
  </div>
</template>

<style scoped>
.ui-canvas-viewport {
  --ui-canvas-viewport-gutter: var(--ui-ruler-size, 1.5rem);

  display: grid;
  grid-template: var(--ui-canvas-viewport-gutter) minmax(0, 1fr) auto / var(--ui-canvas-viewport-gutter) minmax(0, 1fr);
  box-sizing: border-box;
  inline-size: min(100%, 30rem);
  min-inline-size: 0;
  min-block-size: 0;
  overflow: clip;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
}

.ui-canvas-viewport[data-hide-rulers] { --ui-canvas-viewport-gutter: 0px; }

.ui-canvas-viewport[data-fill] {
  inline-size: 100%;
  block-size: 100%;
  border: 0;
  border-radius: 0;
}

.ui-canvas-viewport__corner,
.ui-canvas-viewport__rail {
  position: relative;
  min-inline-size: 0;
  min-block-size: 0;
  overflow: clip;
  background: var(--ui-color-surface-muted);
}

.ui-canvas-viewport__corner {
  display: grid;
  grid-area: 1 / 1;
  place-items: center;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-ruler-font-size, calc(var(--ui-font-size-caption) / 1.2));
  line-height: 1;
}

.ui-canvas-viewport__rail--horizontal {
  grid-area: 1 / 2;
  box-shadow: inset 0 -1px var(--ui-color-divider);
}

.ui-canvas-viewport__rail--vertical {
  grid-area: 2 / 1;
  box-shadow: inset -1px 0 var(--ui-color-divider);
}

.ui-canvas-viewport__rail--vertical:dir(rtl) { box-shadow: inset 1px 0 var(--ui-color-divider); }

.ui-canvas-viewport__axis { position: absolute; }

.ui-canvas-viewport__rail--horizontal > .ui-canvas-viewport__axis {
  inset-block-end: 0;
  left: var(--ui-canvas-viewport-axis-offset, 0px);
  inline-size: var(--ui-canvas-viewport-axis-length, 100%);
  block-size: 100%;
}

.ui-canvas-viewport__rail--vertical > .ui-canvas-viewport__axis {
  inset-block-start: var(--ui-canvas-viewport-axis-offset, 0px);
  inset-inline: 0;
  inline-size: 100%;
  block-size: var(--ui-canvas-viewport-axis-length, 100%);
}

.ui-canvas-viewport__area {
  position: relative;
  grid-area: 2 / 2;
  min-inline-size: 0;
  min-block-size: 0;
  aspect-ratio: var(--ui-canvas-viewport-aspect-ratio);
  overflow: clip;
  background: var(--ui-color-surface);
}

.ui-canvas-viewport[data-fill] > .ui-canvas-viewport__area {
  aspect-ratio: auto;
  background: transparent;
}

.ui-canvas-viewport[data-interactive] > .ui-canvas-viewport__area {
  touch-action: none;
  user-select: none;
  cursor: grab;
}

.ui-canvas-viewport[data-interactive]:not([data-fill]) > .ui-canvas-viewport__area { background: var(--ui-color-surface-muted); }
.ui-canvas-viewport[data-interactive] > .ui-canvas-viewport__area[data-panning] { cursor: grabbing; }

.ui-canvas-viewport__area:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: calc(-1 * var(--ui-focus-ring-width));
}

.ui-canvas-viewport__sheet {
  position: relative;
  display: grid;
  inline-size: 100%;
  block-size: 100%;
  place-items: center;
}

.ui-canvas-viewport[data-projected] > .ui-canvas-viewport__area > .ui-canvas-viewport__sheet {
  position: absolute;
  top: var(--ui-canvas-viewport-sheet-y, 0px);
  left: var(--ui-canvas-viewport-sheet-x, 0px);
  inline-size: var(--ui-canvas-viewport-sheet-width, 100%);
  block-size: var(--ui-canvas-viewport-sheet-height, 100%);
  border-radius: var(--ui-radius-2xs);
  outline: 1px solid var(--ui-color-divider);
  background-color: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-elevated);
}

.ui-canvas-viewport__sheet[data-grid] {
  --ui-canvas-viewport-grid-fine-color: color-mix(in srgb, var(--ui-color-divider) 55%, transparent);

  background-image: linear-gradient(to right, var(--ui-color-divider) 1px, transparent 1px),
    linear-gradient(to bottom, var(--ui-color-divider) 1px, transparent 1px),
    linear-gradient(to right, var(--ui-canvas-viewport-grid-fine-color) 1px, transparent 1px),
    linear-gradient(to bottom, var(--ui-canvas-viewport-grid-fine-color) 1px, transparent 1px);
  background-size: var(--ui-canvas-viewport-grid-major-size), var(--ui-canvas-viewport-grid-major-size),
    var(--ui-canvas-viewport-grid-size), var(--ui-canvas-viewport-grid-size);
}

.ui-canvas-viewport__controls {
  display: flex;
  grid-area: 3 / 1 / 4 / -1;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-2xs);
  padding: var(--ui-space-2xs) var(--ui-space-xs);
  border-block-start: 1px solid var(--ui-color-divider);
  background: var(--ui-color-surface);
}

.ui-canvas-viewport__zoom {
  min-inline-size: 4ch;
  text-align: center;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-caption);
  font-variant-numeric: tabular-nums;
}
</style>
