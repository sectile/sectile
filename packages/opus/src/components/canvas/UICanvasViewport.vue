<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import UIIconButton from '../button/UIIconButton.vue'
import { FitIcon, ZoomInIcon, ZoomOutIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import RulerAxis from './RulerAxis.vue'
import { canvasMessages } from './canvas.messages'
import type { CanvasViewportProps, CanvasViewportView } from './canvas-viewport.contracts'
import { useCanvasViewportView } from './canvas-viewport.view'
import { rulerSpacing, type RulerProps } from './ruler-options'

const props = withDefaults(defineProps<CanvasViewportProps>(), { interactive: true, controls: true })
const unitId = useId()
const view = defineModel<CanvasViewportView | null>('view', { default: null })
defineSlots<{ default?(): unknown }>()

const area = useTemplateRef<HTMLDivElement>('area')
const { size, ready, scale, zoom, limits, sheet, origin, panning, fit, zoomBy, wheel } = useCanvasViewportView(area, props, view)
defineExpose({ fit, zoomBy })

const messages = useMessages('canvas', canvasMessages)
const showRulers = computed(() => !!props.rulers && props.rulers.visible !== false)
const unit = computed(() => props.rulers?.unit)
const xAxis = computed(() => ({
  label: messages.value.horizontalRuler, ...props.rulers?.x, end: (props.rulers?.x?.start ?? 0) + props.width,
}))
const yAxis = computed(() => ({
  label: messages.value.verticalRuler, ...props.rulers?.y, end: (props.rulers?.y?.start ?? 0) + props.height,
}))
const xSpacing = computed(() => rulerSpacing(scale.value, xAxis.value))
const ySpacing = computed(() => rulerSpacing(scale.value, yAxis.value))
const aspectRatio = computed(() => {
  const ratio = props.width / props.height
  return props.width > 0 && props.height > 0 && ratio > 0 && Number.isFinite(ratio) ? ratio : 1
})

/** `before` is the space before the sheet and `after` the space behind it, negative for a part out of view. */
function projectAxis(axis: RulerProps, { length, before, after }: { length: number; before: number; after: number }, spacing: ReturnType<typeof rulerSpacing>) {
  // The marks are measured from the edge of the sheet that has the start value.
  const origin = axis.reverse ? after : before
  const axisStart = axis.start ?? 0
  const pixelsPerUnit = scale.value
  const { step, majorEvery } = spacing
  const interval = step * majorEvery
  if (length <= 0 || pixelsPerUnit <= 0 || interval <= 0
    || ![origin, axisStart, interval, pixelsPerUnit].every(Number.isFinite)) return

  // Align the visible segment to the axis's major marks so panning keeps their phase.
  const first = Math.floor(-origin / pixelsPerUnit / interval) * interval
  const start = axisStart + first
  const end = axisStart + (length - origin) / pixelsPerUnit
  const offset = origin + first * pixelsPerUnit
  if (end <= start || ![start, end, offset, length - offset].every(Number.isFinite)) return

  return {
    axis: { ...axis, start, end, step, majorEvery },
    style: {
      '--opus-canvas-viewport-axis-offset': `${axis.reverse ? 0 : offset}px`,
      '--opus-canvas-viewport-axis-length': `${length - offset}px`,
    },
  }
}

function extent(length: number, before: number, sheetLength: number) {
  return { length, before, after: length - before - sheetLength }
}

const horizontal = computed(() => ready.value
  ? projectAxis(xAxis.value, extent(size.value.width, origin.value.x, sheet.value.width), xSpacing.value)
  : { axis: xAxis.value, style: undefined })
const vertical = computed(() => ready.value
  ? projectAxis(yAxis.value, extent(size.value.height, origin.value.y, sheet.value.height), ySpacing.value)
  : { axis: yAxis.value, style: undefined })

const sheetStyle = computed(() => {
  if (!ready.value) return
  const { x, y } = origin.value
  const style = {
    '--opus-canvas-viewport-sheet-x': `${x}px`,
    '--opus-canvas-viewport-sheet-y': `${y}px`,
    '--opus-canvas-viewport-sheet-width': `${sheet.value.width}px`,
    '--opus-canvas-viewport-sheet-height': `${sheet.value.height}px`,
  }
  if (!props.grid) return style

  const gapX = xSpacing.value.step * scale.value
  const gapY = ySpacing.value.step * scale.value
  return {
    ...style,
    '--opus-canvas-viewport-grid-size': `${gapX}px ${gapY}px`,
    '--opus-canvas-viewport-grid-major-size': `${gapX * xSpacing.value.majorEvery}px ${gapY * ySpacing.value.majorEvery}px`,
  }
})
</script>

<template>
  <div class="opus-canvas-viewport" :data-fill="fill || undefined" :data-hide-rulers="!showRulers || undefined" :data-interactive="interactive || undefined"
    :data-projected="ready || undefined"
    :style="{ '--opus-canvas-viewport-aspect-ratio': aspectRatio }">
    <template v-if="showRulers">
      <div :id="unit ? unitId : undefined" class="opus-canvas-viewport__corner" aria-hidden="true">{{ unit }}</div>
      <div class="opus-canvas-viewport__rail opus-canvas-viewport__rail--horizontal">
        <RulerAxis v-if="horizontal" v-bind="horizontal.axis" class="opus-canvas-viewport__axis"
          :aria-describedby="unit && horizontal.axis.label ? unitId : undefined"
          :style="horizontal.style" :clip-labels="ready" dir="ltr" />
      </div>
      <div class="opus-canvas-viewport__rail opus-canvas-viewport__rail--vertical">
        <RulerAxis v-if="vertical" v-bind="vertical.axis" class="opus-canvas-viewport__axis"
          :aria-describedby="unit && vertical.axis.label ? unitId : undefined"
          :style="vertical.style" :clip-labels="ready" orientation="vertical" />
      </div>
    </template>
    <div ref="area" class="opus-canvas-viewport__area" :role="interactive || label ? 'region' : undefined"
      :aria-label="label ?? (interactive ? messages.workArea : undefined)" :tabindex="interactive ? 0 : undefined"
      :aria-describedby="(interactive || label) && showRulers && unit ? unitId : undefined"
      :aria-keyshortcuts="interactive ? 'ArrowLeft ArrowRight ArrowUp ArrowDown Home' : undefined"
      :data-panning="panning || undefined" @wheel="wheel">
      <div class="opus-canvas-viewport__sheet" :data-grid="grid && ready || undefined" :data-reverse-x="xAxis.reverse || undefined"
        :data-reverse-y="yAxis.reverse || undefined" :style="sheetStyle"><slot /></div>
    </div>
    <div v-if="interactive && controls" class="opus-canvas-viewport__controls" role="group" :aria-label="messages.zoomControls">
      <UIIconButton shape="circle" :icon="ZoomOutIcon" :label="messages.zoomOut" :title="messages.zoomOut" size="sm" variant="ghost"
        :disabled="zoom <= limits.min" @click="zoomBy(-25)" />
      <span class="opus-canvas-viewport__zoom">{{ Math.round(zoom) }}%</span>
      <UIIconButton shape="circle" :icon="ZoomInIcon" :label="messages.zoomIn" :title="messages.zoomIn" size="sm" variant="ghost"
        :disabled="zoom >= limits.max" @click="zoomBy(25)" />
      <UIIconButton shape="circle" :icon="FitIcon" :label="messages.fit" :title="messages.fit" size="sm" variant="ghost" @click="fit" />
    </div>
  </div>
</template>

<style scoped>
.opus-canvas-viewport {
  --opus-canvas-viewport-gutter: var(--opus-ruler-size, var(--opus-control-height-xs));

  display: grid;
  grid-template: var(--opus-canvas-viewport-gutter) minmax(0, 1fr) auto / var(--opus-canvas-viewport-gutter) minmax(0, 1fr);
  box-sizing: border-box;
  inline-size: min(100%, 30rem);
  min-inline-size: 0;
  min-block-size: 0;
  overflow: clip;
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
}

.opus-canvas-viewport[data-hide-rulers] { --opus-canvas-viewport-gutter: 0px; }

.opus-canvas-viewport[data-fill] {
  inline-size: 100%;
  block-size: 100%;
  border: 0;
  border-radius: 0;
}

.opus-canvas-viewport__corner,
.opus-canvas-viewport__rail {
  position: relative;
  min-inline-size: 0;
  min-block-size: 0;
  overflow: clip;
  background: var(--opus-color-surface);
}

.opus-canvas-viewport__corner {
  display: grid;
  grid-area: 1 / 1;
  place-items: center;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-ruler-font-size, calc(var(--opus-font-size-caption) / 1.2));
  line-height: 1;
}

.opus-canvas-viewport__rail--horizontal {
  grid-area: 1 / 2;
  box-shadow: inset 0 -1px var(--opus-color-divider);
}

.opus-canvas-viewport__rail--vertical {
  grid-area: 2 / 1;
  box-shadow: inset calc(-1px * var(--opus-direction)) 0 var(--opus-color-divider);
}

.opus-canvas-viewport__axis { position: absolute; }

.opus-canvas-viewport__rail--horizontal > .opus-canvas-viewport__axis {
  inset-block-end: 0;
  left: var(--opus-canvas-viewport-axis-offset, 0px);
  inline-size: var(--opus-canvas-viewport-axis-length, 100%);
  block-size: 100%;
}

.opus-canvas-viewport__rail--vertical > .opus-canvas-viewport__axis {
  inset-block-start: var(--opus-canvas-viewport-axis-offset, 0px);
  inset-inline: 0;
  inline-size: 100%;
  block-size: var(--opus-canvas-viewport-axis-length, 100%);
}

.opus-canvas-viewport__area {
  position: relative;
  grid-area: 2 / 2;
  min-inline-size: 0;
  min-block-size: 0;
  aspect-ratio: var(--opus-canvas-viewport-aspect-ratio);
  overflow: clip;
  background: var(--opus-color-raised);
}

.opus-canvas-viewport[data-fill] > .opus-canvas-viewport__area {
  aspect-ratio: auto;
  background: transparent;
}

.opus-canvas-viewport[data-interactive] > .opus-canvas-viewport__area {
  touch-action: none;
  user-select: none;
  cursor: grab;
}

.opus-canvas-viewport[data-interactive]:not([data-fill]) > .opus-canvas-viewport__area { background: var(--opus-color-canvas); }
.opus-canvas-viewport[data-interactive] > .opus-canvas-viewport__area[data-panning] { cursor: grabbing; }

.opus-canvas-viewport__area:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: calc(-1 * var(--opus-focus-ring-width));
}

.opus-canvas-viewport__sheet {
  position: relative;
  display: grid;
  inline-size: 100%;
  block-size: 100%;
  place-items: center;
}

.opus-canvas-viewport[data-projected] > .opus-canvas-viewport__area > .opus-canvas-viewport__sheet {
  position: absolute;
  top: var(--opus-canvas-viewport-sheet-y, 0px);
  left: var(--opus-canvas-viewport-sheet-x, 0px);
  inline-size: var(--opus-canvas-viewport-sheet-width, 100%);
  block-size: var(--opus-canvas-viewport-sheet-height, 100%);
  border-radius: var(--opus-radius-2xs);
  outline: 1px solid var(--opus-color-divider);
  background-color: var(--opus-color-raised);
  box-shadow: var(--opus-shadow-elevated);
}

.opus-canvas-viewport__sheet[data-grid] {
  --opus-canvas-viewport-grid-fine-color: color-mix(in srgb, var(--opus-color-divider) 55%, transparent);
  --opus-canvas-viewport-grid-x: left;
  --opus-canvas-viewport-grid-x-direction: to right;
  --opus-canvas-viewport-grid-y: top;
  --opus-canvas-viewport-grid-y-direction: to bottom;

  background-image: linear-gradient(var(--opus-canvas-viewport-grid-x-direction), var(--opus-color-divider) 1px, transparent 1px),
    linear-gradient(var(--opus-canvas-viewport-grid-y-direction), var(--opus-color-divider) 1px, transparent 1px),
    linear-gradient(var(--opus-canvas-viewport-grid-x-direction), var(--opus-canvas-viewport-grid-fine-color) 1px, transparent 1px),
    linear-gradient(var(--opus-canvas-viewport-grid-y-direction), var(--opus-canvas-viewport-grid-fine-color) 1px, transparent 1px);
  background-position: var(--opus-canvas-viewport-grid-x) var(--opus-canvas-viewport-grid-y);
  background-size: var(--opus-canvas-viewport-grid-major-size), var(--opus-canvas-viewport-grid-major-size),
    var(--opus-canvas-viewport-grid-size), var(--opus-canvas-viewport-grid-size);
}

.opus-canvas-viewport__sheet[data-reverse-x] {
  --opus-canvas-viewport-grid-x: right;
  --opus-canvas-viewport-grid-x-direction: to left;
}

.opus-canvas-viewport__sheet[data-reverse-y] {
  --opus-canvas-viewport-grid-y: bottom;
  --opus-canvas-viewport-grid-y-direction: to top;
}

.opus-canvas-viewport__controls {
  display: flex;
  grid-area: 3 / 1 / 4 / -1;
  align-items: center;
  justify-content: flex-end;
  gap: var(--opus-space-2xs);
  padding: var(--opus-space-2xs) var(--opus-space-xs);
  border-block-start: 1px solid var(--opus-color-divider);
  background: var(--opus-color-surface);
}

.opus-canvas-viewport__zoom {
  min-inline-size: 4ch;
  text-align: center;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  font-variant-numeric: tabular-nums;
}
</style>
