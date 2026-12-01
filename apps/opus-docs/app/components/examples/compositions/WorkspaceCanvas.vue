<script setup lang="ts">
import { useMediaGesture, useShortcuts, type MediaGestureInput } from "@connextable/ui";
import { computed, ref, useTemplateRef, watch } from "vue";

const props = defineProps<{
  canvas: { width: number; height: number; unit: string; unitLabel: string; pixelsPerUnit: number; step: number };
  zoomLimits: { min: number; max: number };
  grid?: boolean;
  hideRulers?: boolean;
}>();

type Point = { x: number; y: number };
type CanvasView = Point & { zoom: number };
const view = defineModel<CanvasView | null>("view", { required: true });
const sheetArea = useTemplateRef<HTMLDivElement>("sheetArea");
const areaSize = ref({ width: 0, height: 0 });
const panning = ref(false);
const zoom = computed(() => view.value?.zoom ?? 100);
const scale = computed(() => props.canvas.pixelsPerUnit * zoom.value / 100);
const majorEvery = computed(() => zoom.value < 55 ? 10 : 5);
const center = computed(() => ({ x: areaSize.value.width / 2, y: areaSize.value.height / 2 }));
const visibleView = computed(() => keepSheetVisible(view.value ?? { x: 0, y: 0, zoom: zoom.value }));
const origin = computed(() => ({
  x: center.value.x + visibleView.value.x - props.canvas.width * scale.value / 2,
  y: center.value.y + visibleView.value.y - props.canvas.height * scale.value / 2,
}));
const horizontalRuler = computed(() => rulerSpan(areaSize.value.width, origin.value.x));
const verticalRuler = computed(() => rulerSpan(areaSize.value.height, origin.value.y));
const rulerLabelHalfSpan = 14;

watch(sheetArea, (area, _, onCleanup) => {
  if (!area) return;
  const observer = new ResizeObserver(([entry]) => {
    if (!entry) return;
    const { width, height } = entry.contentRect;
    areaSize.value = { width, height };
    if (view.value === null) fit();
  });
  observer.observe(area);
  onCleanup(() => observer.disconnect());
}, { flush: "post" });

function rulerSpan(areaPixels: number, origin: number) {
  const pixelsPerUnit = scale.value;
  const majorInterval = props.canvas.step * majorEvery.value;
  const start = Math.floor(-origin / pixelsPerUnit / majorInterval) * majorInterval;
  const end = (areaPixels - origin) / pixelsPerUnit;

  return {
    start,
    end,
    style: {
      "--ruler-offset": `${origin + start * pixelsPerUnit}px`,
      "--ruler-length": `${(end - start) * pixelsPerUnit}px`,
    },
    formatLabel(value: number) {
      const position = origin + value * pixelsPerUnit;
      return position >= rulerLabelHalfSpan && position <= areaPixels - rulerLabelHalfSpan ? String(value) : "";
    },
  };
}

function limitZoom(zoom: number) {
  return Math.min(props.zoomLimits.max, Math.max(props.zoomLimits.min, zoom));
}

function limitOffset(offset: number, viewport: number, sheet: number) {
  const visibleEdge = Math.min(32, viewport / 2, sheet / 2);
  const limit = (viewport + sheet) / 2 - visibleEdge;
  return Math.min(limit, Math.max(-limit, offset));
}

function keepSheetVisible(next: CanvasView): CanvasView {
  const { width, height } = areaSize.value;
  if (!width || !height) return next;
  const pixelsPerUnit = props.canvas.pixelsPerUnit * next.zoom / 100;
  return {
    zoom: next.zoom,
    x: limitOffset(next.x, width, props.canvas.width * pixelsPerUnit),
    y: limitOffset(next.y, height, props.canvas.height * pixelsPerUnit),
  };
}

function moveView(before: Point, after: Point, requestedZoom = zoom.value) {
  const previous = visibleView.value;
  const { x, y } = center.value;
  const nextZoom = limitZoom(requestedZoom);
  const ratio = nextZoom / previous.zoom;
  view.value = keepSheetVisible({
    zoom: nextZoom,
    x: after.x - x + (x + previous.x - before.x) * ratio,
    y: after.y - y + (y + previous.y - before.y) * ratio,
  });
}

function midpoint(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function move(input: MediaGestureInput) {
  if (input.kind === "drag") {
    const measured = gesture.measure([input.before, input.after]);
    if (measured.ok) moveView(...measured.value.points);
    return;
  }

  const measured = gesture.measure([...input.before, ...input.after]);
  if (!measured.ok) return;
  const [beforeA, beforeB, afterA, afterB] = measured.value.points;
  const before = Math.hypot(beforeA.x - beforeB.x, beforeA.y - beforeB.y);
  const after = Math.hypot(afterA.x - afterB.x, afterA.y - afterB.y);
  const nextZoom = before > 0 ? zoom.value * after / before : zoom.value;
  moveView(midpoint(beforeA, beforeB), midpoint(afterA, afterB), nextZoom);
}

const gesture = useMediaGesture({
  element: sheetArea,
  admitPointer: ({ origin, pointerType, protectedOrigin }) => !protectedOrigin
    || pointerType === "touch" && Boolean(origin.closest("[data-object]")),
  onStart() {
    panning.value = true;
    return true;
  },
  onMove: move,
  onEnd() { panning.value = false; },
});

function hasCanvasFocus() {
  return sheetArea.value?.matches(":focus") ?? false;
}

function panShortcut(x: number, y: number) {
  return { enabled: hasCanvasFocus, repeat: true, handler: () => moveView({ x: 0, y: 0 }, { x, y }) };
}

useShortcuts({
  ArrowLeft: panShortcut(32, 0),
  ArrowRight: panShortcut(-32, 0),
  ArrowUp: panShortcut(0, 32),
  ArrowDown: panShortcut(0, -32),
  Home: { enabled: hasCanvasFocus, handler: fit },
}, { target: sheetArea });

function wheel(event: WheelEvent) {
  if (!hasCanvasFocus() || panning.value || event.defaultPrevented || !event.cancelable || event.altKey || event.metaKey) return;
  const measured = gesture.measure([{ x: event.clientX, y: event.clientY }]);
  if (!measured.ok) return;
  const { viewport, points: [point] } = measured.value;
  const units = event.deltaMode;
  const dx = event.deltaX * (units === 2 ? viewport.width : units === 1 ? 16 : 1);
  const dy = event.deltaY * (units === 2 ? viewport.height : units === 1 ? 16 : 1);
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || dx === 0 && dy === 0) return;

  event.preventDefault();
  if (event.ctrlKey) moveView(point, point, zoom.value * Math.exp(-dy / 200));
  else moveView(point, { x: point.x - dx, y: point.y - dy });
}

function zoomBy(delta: number) {
  moveView(center.value, center.value, zoom.value + delta);
}

function fit() {
  gesture.cancel();
  const { width, height } = areaSize.value;
  if (!width || !height) return;

  const { width: canvasWidth, height: canvasHeight, pixelsPerUnit } = props.canvas;
  const widthScale = (width - 32) / (canvasWidth * pixelsPerUnit);
  const heightScale = (height - 32) / (canvasHeight * pixelsPerUnit);
  view.value = { zoom: limitZoom(Math.floor(Math.min(widthScale, heightScale) * 100)), x: 0, y: 0 };
}

defineExpose({ fit, zoomBy });
</script>

<template>
  <div class="sheet-stage" dir="ltr" :data-hide-rulers="hideRulers || undefined" :style="{
    '--sheet-width': `${canvas.width * scale}px`,
    '--sheet-height': `${canvas.height * scale}px`,
    '--sheet-grid': `${canvas.step * scale}px`,
    '--sheet-grid-major': `${canvas.step * majorEvery * scale}px`,
    '--sheet-pan-x': `${visibleView.x}px`,
    '--sheet-pan-y': `${visibleView.y}px`,
  }">
    <div v-if="!hideRulers" class="sheet-ruler-corner" aria-hidden="true">{{ canvas.unit }}</div>
    <div v-if="!hideRulers" class="sheet-ruler-rail sheet-ruler-rail--top">
      <UIRuler class="sheet-ruler-x" :style="horizontalRuler.style" :start="horizontalRuler.start" :end="horizontalRuler.end"
        :step="canvas.step" :major-every="majorEvery" :format-label="horizontalRuler.formatLabel" :label="`가로 눈금, ${canvas.unitLabel}`" />
    </div>
    <div v-if="!hideRulers" class="sheet-ruler-rail sheet-ruler-rail--left">
      <UIRuler class="sheet-ruler-y" :style="verticalRuler.style" :start="verticalRuler.start" :end="verticalRuler.end"
        :step="canvas.step" :major-every="majorEvery" :format-label="verticalRuler.formatLabel"
        orientation="vertical" :label="`세로 눈금, ${canvas.unitLabel}`" />
    </div>
    <div ref="sheetArea" class="sheet-area" role="region" aria-label="시안 보기 영역" tabindex="0"
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home" :data-panning="panning || undefined" @wheel="wheel">
      <div class="sheet" :class="{ 'sheet--grid': grid }"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
.sheet-stage {
  --ui-ruler-size: 1.5rem;
  --ui-ruler-font-size: calc(var(--ui-font-size-caption) / 1.2);

  position: relative;
  display: grid;
  grid-template: var(--ui-ruler-size) minmax(0, 1fr) / var(--ui-ruler-size) minmax(0, 1fr);
  block-size: 100%;
}

.sheet-stage[data-hide-rulers] { grid-template: 0 minmax(0, 1fr) / 0 minmax(0, 1fr); }

.sheet-ruler-corner,
.sheet-ruler-rail {
  position: sticky;
  display: grid;
  background: var(--ui-color-surface);
}

.sheet-ruler-corner {
  z-index: 2;
  grid-area: 1 / 1;
  inset-block-start: 0;
  inset-inline-start: 0;
  place-items: center;
  box-shadow: inset -1px -1px var(--ui-color-divider);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-ruler-font-size);
}

.sheet-ruler-rail {
  z-index: 1;
  overflow: clip;
}

.sheet-ruler-rail--top {
  grid-area: 1 / 2;
  inset-block-start: 0;
  box-shadow: inset 0 -1px var(--ui-color-divider);
}

.sheet-ruler-rail--left {
  grid-area: 2 / 1;
  inset-inline-start: 0;
  box-shadow: inset -1px 0 var(--ui-color-divider);
}

.sheet-ruler-rail > .sheet-ruler-x {
  position: absolute;
  inset-block-end: 0;
  inset-inline-start: var(--ruler-offset);
  inline-size: var(--ruler-length);
}

.sheet-ruler-rail > .sheet-ruler-y {
  position: absolute;
  inset-block-start: var(--ruler-offset);
  inset-inline: 0;
  block-size: var(--ruler-length);
}

.sheet-area {
  position: relative;
  grid-area: 2 / 2;
  overflow: clip;
  touch-action: none;
  user-select: none;
  cursor: grab;
}

.sheet-area[data-panning] { cursor: grabbing; }

.sheet-area:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: calc(-1 * var(--ui-focus-ring-width));
}

.sheet {
  position: absolute;
  inset: 50% auto auto 50%;
  translate: calc(-50% + var(--sheet-pan-x)) calc(-50% + var(--sheet-pan-y));
  inline-size: var(--sheet-width);
  block-size: var(--sheet-height);
  border-radius: var(--ui-radius-2xs);
  background: var(--ui-color-surface);
  outline: 1px solid var(--ui-color-divider);
  box-shadow: 0 0.25rem 0.75rem rgb(0 0 0 / 10%);
}

.sheet--grid {
  --sheet-grid-fine-color: color-mix(in srgb, var(--ui-color-divider) 55%, transparent);

  background-image: linear-gradient(to right, var(--ui-color-divider) 1px, transparent 1px),
    linear-gradient(to bottom, var(--ui-color-divider) 1px, transparent 1px),
    linear-gradient(to right, var(--sheet-grid-fine-color) 1px, transparent 1px),
    linear-gradient(to bottom, var(--sheet-grid-fine-color) 1px, transparent 1px);
  background-size: var(--sheet-grid-major) var(--sheet-grid-major), var(--sheet-grid-major) var(--sheet-grid-major),
    var(--sheet-grid) var(--sheet-grid), var(--sheet-grid) var(--sheet-grid);
}
</style>
