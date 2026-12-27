import { getChartDataBatch, type ChartDataBatch, type ChartPolygonBatch, type ChartProjectionBatch } from '@sectile/chart/projection'
import type { ChartFrame, ChartFrameBatch } from '@sectile/chart/motion'
import type { ChartRGBA, NormalizedChartRenderStyle } from '../chart.contracts.js'

type ChartPaintBatch = { readonly kind: 'screen'; readonly batch: ChartFrameBatch }
  | { readonly kind: 'data'; readonly batch: ChartDataBatch; readonly part: number }

/** Whether a frame is on its way. Its typed arrays are then written again by the frame after it. */
export function isMovingFrame(frame: ChartFrame): boolean { return frame.progress !== undefined }

export function chartPaintBatches(frame: ChartFrame, subset: readonly ChartProjectionBatch[] | undefined, fallback: ChartRGBA): readonly ChartPaintBatch[] {
  // The data of a frame on its way is that of its target, so only the pixels say where a mark is.
  if (isMovingFrame(frame)) return ((subset ?? frame.batches) as readonly ChartFrameBatch[]).map((batch) => ({ kind: 'screen', batch: fadedBatch(batch, fallback) }))
  if (subset === undefined && frame.batches.length === 0 && frame.dataBatches !== undefined
    && frame.dataBatches.every((batch) => batch.screenBatchIndex === undefined)) {
    return frame.dataBatches.map((batch) => ({ kind: 'data', batch, part: batch.part ?? 0 }))
  }
  return (subset ?? frame.batches).map((screen) => {
    const data = getChartDataBatch(frame, screen)
    if (data === undefined) return { kind: 'screen', batch: screen }
    const colors = screen.colors
    return { kind: 'data', batch: colors === undefined || colors === data.colors ? data : { ...data, colors }, part: screen.part ?? 0 }
  })
}

/** Writes the opacity of a batch and its marks into their colors, so both backends draw them like any other color. */
function fadedBatch(batch: ChartFrameBatch, fallback: ChartRGBA): ChartFrameBatch {
  const { batchOpacity = 1, markOpacity } = batch
  if (batchOpacity === 1 && markOpacity === undefined) return batch
  if (batch.type === 'polygon') return { ...batch, opacity: (batch.opacity ?? 1) * batchOpacity }
  if (batch.type === 'polyline' && batch.draw !== undefined) {
    const { draw } = batch
    // The opacity of a mark holds for each segment that starts at it, such as the wicks of a candle.
    const segments = markOpacity && Float32Array.from({ length: draw.segments.length / 4 }, (_, segment) => markOpacity[draw.endpoints[segment * 2]!] ?? 1)
    return { ...batch, draw: { ...draw, colors: fadedColors(draw.colors, draw.segments.length / 4, batchOpacity, segments, fallback) } }
  }
  return { ...batch, colors: fadedColors(batch.colors, batch.identityIndices.length, batchOpacity, markOpacity, fallback) }
}

function fadedColors(colors: Uint8Array | undefined, count: number, opacity: number, markOpacity: Float32Array | undefined, fallback: ChartRGBA): Uint8Array {
  const output = new Uint8Array(count * 4)
  if (colors !== undefined) output.set(colors.length > output.length ? colors.subarray(0, output.length) : colors)
  for (let index = 0; index < count; index += 1) {
    const offset = index * 4
    if (colors === undefined || offset + 3 >= colors.length) for (let channel = 0; channel < 4; channel += 1) output[offset + channel] = Math.round((fallback[channel] as number) * 255)
    output[offset + 3] = Math.round((output[offset + 3] as number) * opacity * (markOpacity?.[index] ?? 1))
  }
  return output
}

/** Consecutive triangles of one opacity, each run a single draw. */
export function polygonRuns(batch: ChartPolygonBatch & Pick<ChartFrameBatch, 'markOpacity'>): readonly { readonly start: number; readonly end: number; readonly opacity: number }[] {
  const count = batch.triangles.length / 3
  const { markOpacity } = batch
  if (markOpacity === undefined) return count === 0 ? [] : [{ start: 0, end: count, opacity: 1 }]
  const runs: { readonly start: number; readonly end: number; readonly opacity: number }[] = []
  for (let start = 0; start < count;) {
    const opacity = markOpacity[start] ?? 1
    let end = start + 1
    while (end < count && (markOpacity[end] ?? 1) === opacity) end += 1
    if (opacity > 0) runs.push({ start, end, opacity })
    start = end
  }
  return runs
}

export function polygonPaint(batch: ChartPolygonBatch, fallback: readonly number[], markOpacity = 1): ChartRGBA {
  const color = batch.colors
  const opacity = (batch.opacity ?? 1) * markOpacity
  return color !== undefined && color.length >= 4
    ? [(color[0] as number) / 255, (color[1] as number) / 255, (color[2] as number) / 255, ((color[3] as number) / 255) * opacity]
    : [fallback[0] as number, fallback[1] as number, fallback[2] as number, (fallback[3] as number) * opacity]
}

/**
 * Where a frame on its way may draw. Marks slide in from beyond the plot and out of it. The margin leaves whole
 * what lies on the edge at rest.
 */
export function movingClip(frame: ChartFrame, style: NormalizedChartRenderStyle): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | undefined {
  const plot = isMovingFrame(frame) ? frame.layout?.plot : undefined
  if (plot === undefined) return undefined
  const margin = Math.max(style.pointRadius, style.lineWidth)
  return { x: plot.x - margin, y: plot.y - margin, width: plot.width + 2 * margin, height: plot.height + 2 * margin }
}
