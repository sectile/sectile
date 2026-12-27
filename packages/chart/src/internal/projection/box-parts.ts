import type { ChartAxisLayout } from '../layout/layout.contracts.js'
import { readPackedLayerValue } from '../model/layer-owner.js'
import type { PackedChartLayer } from '../model/model.store.js'
import { chartFail, chartOK } from '../chart.result.js'
import type { ChartResult } from '../../result.js'
import { LOWER_CAP, LOWER_STROKE, MEDIAN_STROKE, UPPER_CAP, UPPER_STROKE, writeClippedSegment } from './line-segments.js'
import type { ChartPolylineBatch, ChartRectangleBatch } from './project.js'

interface BoxParts {
  readonly body: ChartRectangleBatch
  readonly strokes: ChartPolylineBatch
}

export function projectBoxParts(
  layer: PackedChartLayer, summaries: Float64Array, layerIndex: number, selected: Uint32Array, x: ChartAxisLayout, y: ChartAxisLayout,
): ChartResult<BoxParts> {
  const plot = { x: x.descriptor.range.start, y: y.descriptor.range.end,
    width: x.descriptor.range.end - x.descriptor.range.start, height: y.descriptor.range.start - y.descriptor.range.end }
  const right = plot.x + plot.width
  const bottom = plot.y + plot.height
  const rectangles = new Float32Array(selected.length * 4)
  const bodyIDs = new Uint32Array(selected.length)
  const positions = new Float32Array(selected.length * 2)
  const identityIndices = new Uint32Array(selected.length)
  const segments = new Float32Array(selected.length * 5 * 4)
  const endpoints = new Uint32Array(selected.length * 5 * 2)
  const roles = new Uint8Array(selected.length * 5)
  let bodyCount = 0
  let segmentCount = 0
  const stroke = (box: number, role: number, x1: number, y1: number, x2: number, y2: number): void => {
    if (!writeClippedSegment(segments, segmentCount * 4, plot, x1, y1, x2, y2)) return
    endpoints[segmentCount * 2] = box
    endpoints[segmentCount * 2 + 1] = box
    roles[segmentCount] = role
    segmentCount++
  }
  for (let index = 0; index < selected.length; index++) {
    const source = selected[index] as number
    const slot = readPackedLayerValue(layer.owner, source, 0)
    const left = x.geometryScale.normalize(slot + 0.15)
    const center = x.geometryScale.normalize(slot + 0.5)
    const edge = x.geometryScale.normalize(slot + 0.85)
    const whiskerLow = y.geometryScale.normalize(summaries[source * 5] as number)
    const q1 = y.geometryScale.normalize(summaries[source * 5 + 1] as number)
    const median = y.geometryScale.normalize(summaries[source * 5 + 2] as number)
    const q3 = y.geometryScale.normalize(summaries[source * 5 + 3] as number)
    const whiskerHigh = y.geometryScale.normalize(summaries[source * 5 + 4] as number)
    if (left === null || center === null || edge === null || whiskerLow === null || q1 === null || median === null || q3 === null || whiskerHigh === null
      || ![left, center, edge, whiskerLow, q1, median, q3, whiskerHigh].every(Number.isFinite)) {
      return chartFail('construction', 'chart-projection-invalid', 'Box parts must project within finite geometry.')
    }
    const identity = layer.identityOffset + source
    if (edge >= plot.x && left <= right && q1 >= plot.y && q3 <= bottom) {
      const x1 = Math.max(plot.x, left), y1 = Math.max(plot.y, q3)
      const at = bodyCount * 4
      rectangles[at] = x1
      rectangles[at + 1] = y1
      rectangles[at + 2] = Math.min(right, edge) - x1
      rectangles[at + 3] = Math.min(bottom, q1) - y1
      bodyIDs[bodyCount++] = identity
    }
    positions[index * 2] = Math.max(plot.x, Math.min(right, center))
    positions[index * 2 + 1] = Math.max(plot.y, Math.min(bottom, median))
    identityIndices[index] = identity
    const cap = (edge - left) * 0.25
    stroke(index, MEDIAN_STROKE, left, median, edge, median)
    stroke(index, LOWER_STROKE, center, whiskerLow, center, q1)
    stroke(index, UPPER_STROKE, center, q3, center, whiskerHigh)
    stroke(index, LOWER_CAP, center - cap, whiskerLow, center + cap, whiskerLow)
    stroke(index, UPPER_CAP, center - cap, whiskerHigh, center + cap, whiskerHigh)
  }
  return chartOK({
    body: { type: 'rectangle', layerIndex, hit: 'exact', rectangles: rectangles.subarray(0, bodyCount * 4), identityIndices: bodyIDs.subarray(0, bodyCount) },
    strokes: { type: 'polyline', layerIndex, part: 1, hit: 'segment', positions, offsets: Uint32Array.of(0), identityIndices,
      draw: { segments: segments.subarray(0, segmentCount * 4), endpoints: endpoints.subarray(0, segmentCount * 2), roles: roles.subarray(0, segmentCount) } },
  })
}
