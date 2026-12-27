<script setup lang="ts">
import { computed, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { angularRulerLayout, measureRulerPath, pathRulerLayout, rulerLabelAngle, spatialRulerLayout, svgNumber } from './scale-geometry'
import { useRulerLabels } from './ruler-labels'
import { rulerSpacing, rulerTicks, type ScaleGeometry } from './ruler-options'
import { useElementSize } from '../headless/element-size'

const props = defineProps<{ geometry: ScaleGeometry }>()
const unitId = useId()

const root = useTemplateRef<SVGSVGElement>('root')
const path = useTemplateRef<SVGPathElement>('path')
const size = useElementSize(root)
const hasSize = computed(() => size.value.width > 0 && size.value.height > 0)
const viewport = computed(() => hasSize.value ? size.value : { width: 360, height: 240 })
const pathData = computed(() => props.geometry.type === 'path' ? props.geometry.d : undefined)
const measuredPath = shallowRef<{ d: string; measurement: ReturnType<typeof measureRulerPath> }>()
watch([path, pathData, hasSize], ([element, d]) => {
  measuredPath.value = element && d !== undefined ? { d, measurement: measureRulerPath(element) } : undefined
}, { flush: 'post' })

const layout = computed(() => {
  const geometry = props.geometry
  switch (geometry.type) {
    case 'angle': return angularRulerLayout(geometry, viewport.value)
    case 'path': return pathRulerLayout(geometry, viewport.value, measuredPath.value?.d === geometry.d ? measuredPath.value.measurement : null)
    case 'space': return spatialRulerLayout(geometry, viewport.value)
  }
})

const marks = computed(() => layout.value.tracks.flatMap((track, index) => {
  const { start, end } = track
  const { step: fixedStep, majorEvery, formatLabel } = props.geometry
  const step = fixedStep ?? rulerSpacing(track.length / (end - start), props.geometry).step
  const ticks = rulerTicks({
    start, end, step, endMark: track.closed ? 'omit' : 'include',
    ...(majorEvery === undefined ? {} : { majorEvery }),
    ...(formatLabel === undefined ? {} : { formatLabel }),
  })
  return ticks.flatMap(tick => {
    // The projected axes share the same zero and origin marker.
    if (index > 0 && tick.position === 0) return []
    const { point, normal } = track.sample(tick.position)
    const length = tick.major ? 8 : 4
    return [{
      key: `${index}:${tick.position}`,
      major: tick.major,
      point,
      end: { x: point.x + normal.x * length, y: point.y + normal.y * length },
      label: tick.label ? {
        text: tick.label, x: point.x + normal.x * 18, y: point.y + normal.y * 18,
        normal,
        priority: tick.edge || tick.value === 0 ? 1 : 0, axisName: false,
      } : undefined,
    }]
  })
}))
const labels = computed(() => [
  ...(layout.value.axisNames?.map(({ name, point, normal }) => ({ key: name, text: name, ...point, normal, priority: 2, axisName: true })) ?? []),
  ...marks.value.flatMap(mark => mark.label ? [{ key: mark.key, ...mark.label }] : []),
])
const hiddenLabels = useRulerLabels(root, labels)
</script>

<template>
  <div class="opus-scale">
    <span v-if="geometry.unit" :id="unitId" class="opus-scale__unit" :aria-hidden="!!geometry.label || undefined">{{ geometry.unit }}</span>
    <svg ref="root" class="opus-scale-graphic" :viewBox="`0 0 ${viewport.width} ${viewport.height}`"
      :role="geometry.label ? 'img' : undefined" :aria-label="geometry.label" :aria-hidden="!geometry.label || undefined"
      :aria-describedby="geometry.unit && geometry.label ? unitId : undefined">
      <path v-if="layout.guides" class="opus-scale-graphic__guide" :d="layout.guides" />
      <path v-if="geometry.type === 'path'" ref="path" class="opus-scale-graphic__outline"
        :d="geometry.d" :transform="layout.pathTransform" />
      <path v-if="layout.outline" class="opus-scale-graphic__outline" :d="layout.outline" />
      <line v-for="mark in marks" :key="mark.key" class="opus-scale-graphic__mark" :data-major="mark.major || undefined"
        :x1="svgNumber(mark.point.x)" :y1="svgNumber(mark.point.y)" :x2="svgNumber(mark.end.x)" :y2="svgNumber(mark.end.y)" />
      <circle v-if="layout.origin" class="opus-scale-graphic__origin" :cx="svgNumber(layout.origin.x)" :cy="svgNumber(layout.origin.y)" r="2.5" />
      <text v-for="item in labels" :key="item.key" class="opus-scale-graphic__label" text-anchor="middle" dominant-baseline="central"
        :x="svgNumber(item.x)" :y="svgNumber(item.y)" :transform="`rotate(${svgNumber(rulerLabelAngle(item.normal))} ${svgNumber(item.x)} ${svgNumber(item.y)})`"
        :data-ruler-label="item.key" :data-priority="item.priority"
        :data-axis-name="item.axisName || undefined" :data-hidden="hiddenLabels.has(item.key) || undefined">{{ item.text }}</text>
    </svg>
  </div>
</template>

<style scoped>
.opus-scale {
  inline-size: min(100%, 30rem);
  min-inline-size: 0;
  pointer-events: none;
  user-select: none;
}

.opus-scale__unit {
  display: block;
  margin-block-end: var(--opus-space-2xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-ruler-font-size, calc(var(--opus-font-size-caption) / 1.2));
  line-height: 1;
  overflow-wrap: anywhere;
}

.opus-scale-graphic {
  display: block;
  inline-size: 100%;
  min-inline-size: 0;
  block-size: auto;
  aspect-ratio: 3 / 2;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-ruler-font-size, calc(var(--opus-font-size-caption) / 1.2));
  font-variant-numeric: tabular-nums;
}

.opus-scale-graphic__guide,
.opus-scale-graphic__outline,
.opus-scale-graphic__mark {
  fill: none;
  stroke: var(--opus-color-border-strong);
  vector-effect: non-scaling-stroke;
}

.opus-scale-graphic__guide { stroke: var(--opus-color-divider); }
.opus-scale-graphic__outline { stroke: currentColor; }
.opus-scale-graphic__mark[data-major] { stroke: currentColor; }
.opus-scale-graphic__origin,
.opus-scale-graphic__label { fill: currentColor; }
.opus-scale-graphic__label[data-axis-name] { font-weight: var(--opus-font-weight-semibold); }
.opus-scale-graphic__label[data-hidden] { visibility: hidden; }
</style>
