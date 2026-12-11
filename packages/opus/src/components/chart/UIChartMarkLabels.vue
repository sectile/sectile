<script setup lang="ts">
import { CHART_ARC_STRIDE, CHART_RECTANGLE_STRIDE, type ChartProjection } from '@sectile/chart/projection'
import { computed } from 'vue'
import type { ChartID } from './chart-data'
import { chartTreemapMarks, treemapHeader } from './chart-treemap'

const props = defineProps<{
  projection: ChartProjection | null
  layout: 'hierarchy' | 'flow'
  getLabel: (id: ChartID) => string
}>()

const labels = computed(() => {
  const projection = props.projection
  if (!projection) return []
  const { width, height } = projection.viewport
  const marks: { id: ChartID; text: string; group?: boolean | undefined; x: number; y: number; width: number; align: 'start' | 'end' | 'center' }[] = []
  const treemap = chartTreemapMarks(projection)
  for (const batch of projection.batches) {
    if (batch.type !== 'rectangle' && batch.type !== 'arc') continue
    for (const [mark, identity] of batch.identityIndices.entries()) {
      const id = projection.identities[identity]!
      const text = props.getLabel(id)
      if (!text) continue
      if (batch.type === 'arc') {
        const arc = batch.arcs.subarray(mark * CHART_ARC_STRIDE, (mark + 1) * CHART_ARC_STRIDE)
        const x = arc[0]!, y = arc[1]!, inner = arc[2]!, outer = arc[3]!, start = arc[4]!, end = arc[5]!
        const radius = (inner + outer) / 2
        const angle = (start + end) / 2
        const room = Math.min(100, radius * (end - start), (outer - inner) * 1.7)
        if (outer - inner >= 22 && room >= 38) {
          marks.push({ id, text, x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius, width: room, align: 'center' })
        }
        continue
      }
      const rectangle = batch.rectangles.subarray(mark * CHART_RECTANGLE_STRIDE, (mark + 1) * CHART_RECTANGLE_STRIDE)
      const x = rectangle[0]!, y = rectangle[1]!, w = rectangle[2]!, h = rectangle[3]!
      if (h < 22) continue
      if (props.layout === 'flow') {
        const end = x + w / 2 > width / 2
        marks.push({ id, text, x: end ? x - 6 : x + w + 6, y: y + h / 2, width: Math.min(120, width / 5), align: end ? 'end' : 'start' })
      } else if (w >= 35) {
        const group = treemap?.get(id)?.group
        const line = group ? treemapHeader({ width: w, height: h }) : Math.min(h, 28)
        if (line >= 16) marks.push({ id, text, group, x: x + 9, y: y + line / 2, width: w - 18, align: 'start' })
      }
    }
  }
  return marks.map(mark => ({
    ...mark,
    style: { left: `${mark.x / width * 100}%`, top: `${mark.y / height * 100}%`, maxWidth: `${mark.width}px` },
  }))
})
</script>

<template>
  <div class="opus-chart-mark-labels" aria-hidden="true">
    <span v-for="mark in labels" :key="mark.id" :style="mark.style" :data-align="mark.align" :data-group="mark.group ? '' : undefined">{{ mark.text }}</span>
  </div>
</template>
