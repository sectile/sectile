import type { ChartAxisLayout } from '../layout/layout.contracts.js'
import { readPackedLayerValue } from '../model/layer-owner.js'
import type { PackedChartLayer } from '../model/model.store.js'
import { chartFail, chartOK } from '../chart.result.js'
import type { ChartResult } from '../../result.js'
import { LOWER_STROKE, UPPER_STROKE, writeClippedSegment } from './line-segments.js'
import type { ChartPolylineBatch, ChartRectangleBatch } from './project.js'

interface CandlestickParts {
  readonly body: ChartRectangleBatch
  readonly wicks: ChartPolylineBatch
}

/**
 * Project candle bodies between open and close and wicks from the body to the high and low.
 * Candles are stored in increasing X order, so each body width follows its nearer neighbor.
 */
export function projectCandlestickParts(
  layer: PackedChartLayer, prices: Float64Array, layerIndex: number, selected: Uint32Array, x: ChartAxisLayout, y: ChartAxisLayout,
  body: { readonly ratio: number; readonly maximum: number },
): ChartResult<CandlestickParts> {
  const plot = { x: x.descriptor.range.start, y: y.descriptor.range.end,
    width: x.descriptor.range.end - x.descriptor.range.start, height: y.descriptor.range.start - y.descriptor.range.end }
  const right = plot.x + plot.width
  const bottom = plot.y + plot.height
  const size = layer.owner.size
  const position = (source: number): number | null => x.geometryScale.normalize(readPackedLayerValue(layer.owner, source, 0))
  const rectangles = new Float32Array(selected.length * 4)
  const bodyIDs = new Uint32Array(selected.length)
  const positions = new Float32Array(selected.length * 2)
  const identityIndices = new Uint32Array(selected.length)
  const segments = new Float32Array(selected.length * 2 * 4)
  const endpoints = new Uint32Array(selected.length * 2 * 2)
  const roles = new Uint8Array(selected.length * 2)
  let bodyCount = 0
  let segmentCount = 0
  const stroke = (candle: number, role: number, x1: number, y1: number, y2: number): void => {
    if (y1 === y2 || !writeClippedSegment(segments, segmentCount * 4, plot, x1, y1, x1, y2)) return
    endpoints[segmentCount * 2] = candle
    endpoints[segmentCount * 2 + 1] = candle
    roles[segmentCount] = role
    segmentCount++
  }
  for (let index = 0; index < selected.length; index++) {
    const source = selected[index] as number
    const center = position(source)
    const before = source > 0 ? position(source - 1) : null
    const after = source + 1 < size ? position(source + 1) : null
    const at = source * 4
    const open = y.geometryScale.normalize(prices[at] as number)
    const high = y.geometryScale.normalize(prices[at + 1] as number)
    const low = y.geometryScale.normalize(prices[at + 2] as number)
    const close = y.geometryScale.normalize(prices[at + 3] as number)
    if (center === null || open === null || high === null || low === null || close === null
      || ![center, open, high, low, close].every(Number.isFinite)) {
      return chartFail('construction', 'chart-projection-invalid', 'Candlestick parts must project within finite geometry.')
    }
    const spacing = Math.min(before === null ? Infinity : Math.abs(center - before), after === null ? Infinity : Math.abs(after - center))
    const width = Math.min(body.maximum, spacing * body.ratio)
    // Screen Y grows downward, so the body top is the smaller of the projected open and close.
    const top = Math.min(open, close)
    const base = Math.max(open, close)
    const identity = layer.identityOffset + source
    const left = center - width / 2
    if (width > 0 && left + width >= plot.x && left <= right && base >= plot.y && top <= bottom) {
      const x1 = Math.max(plot.x, left), y1 = Math.max(plot.y, top)
      const offset = bodyCount * 4
      rectangles[offset] = x1
      rectangles[offset + 1] = y1
      rectangles[offset + 2] = Math.min(right, left + width) - x1
      rectangles[offset + 3] = Math.min(bottom, base) - y1
      bodyIDs[bodyCount++] = identity
    }
    positions[index * 2] = Math.max(plot.x, Math.min(right, center))
    positions[index * 2 + 1] = Math.max(plot.y, Math.min(bottom, close))
    identityIndices[index] = identity
    stroke(index, UPPER_STROKE, center, Math.min(high, low), top)
    stroke(index, LOWER_STROKE, center, base, Math.max(high, low))
  }
  return chartOK({
    body: { type: 'rectangle', layerIndex, hit: 'exact', rectangles: rectangles.subarray(0, bodyCount * 4), identityIndices: bodyIDs.subarray(0, bodyCount) },
    wicks: { type: 'polyline', layerIndex, part: 1, hit: 'segment', positions, offsets: Uint32Array.of(0), identityIndices,
      draw: { segments: segments.subarray(0, segmentCount * 4), endpoints: endpoints.subarray(0, segmentCount * 2), roles: roles.subarray(0, segmentCount) } },
  })
}
