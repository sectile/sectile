import type { ChartPlotRect } from '../layout/layout.contracts.js'
import type { ChartPolylineDraw } from './project.js'

/** What a segment is of a box or a candle, see `ChartPolylineDraw.roles`. */
export const MEDIAN_STROKE = 0
export const LOWER_STROKE = 1
export const UPPER_STROKE = 2
export const LOWER_CAP = 3
export const UPPER_CAP = 4

export function packClippedLineSegments(
  positions: Float32Array, offsets: Uint32Array, plot: ChartPlotRect, colors: Uint8Array | undefined,
  stepAfter: boolean,
): ChartPolylineDraw {
  const maximum = Math.max(0, positions.length / 2 - (offsets.length - 1)) * (stepAfter ? 2 : 1)
  const segments = new Float32Array(maximum * 4)
  const endpoints = new Uint32Array(maximum * 2)
  const paint = colors === undefined ? undefined : new Uint8Array(maximum * 4)
  let count = 0
  const append = (first: number, second: number, x1: number, y1: number, x2: number, y2: number, color?: Uint8Array): void => {
    if (!writeClippedSegment(segments, count * 4, plot, x1, y1, x2, y2)) return
    endpoints[count * 2] = first
    endpoints[count * 2 + 1] = second
    if (paint !== undefined && color !== undefined) paint.set(color, count * 4)
    count++
  }
  for (let run = 0; run + 1 < offsets.length; run++) {
    const start = offsets[run] as number
    const end = (offsets[run + 1] as number) - 1
    const color = colors?.subarray(start * 4, start * 4 + 4)
    for (let first = start; first < end; first++) {
      const second = first + 1
      const x1 = positions[first * 2] as number
      const y1 = positions[first * 2 + 1] as number
      const x2 = positions[second * 2] as number
      const y2 = positions[second * 2 + 1] as number
      if (stepAfter) {
        if (x1 !== x2 || y1 === y2) append(first, second, x1, y1, x2, y1, color)
        if (y1 !== y2) append(first, second, x2, y1, x2, y2, color)
      } else append(first, second, x1, y1, x2, y2, color)
    }
  }
  return Object.freeze({ segments: segments.subarray(0, count * 4), endpoints: endpoints.subarray(0, count * 2),
    ...(paint === undefined ? {} : { colors: paint.subarray(0, count * 4) }) })
}

export function writeClippedSegment(
  output: Float32Array, at: number, plot: ChartPlotRect, x1: number, y1: number, x2: number, y2: number,
): boolean {
  const dx = x2 - x1
  const dy = y2 - y1
  const right = plot.x + plot.width
  const bottom = plot.y + plot.height
  if ((dx === 0 && (x1 < plot.x || x1 > right)) || (dy === 0 && (y1 < plot.y || y1 > bottom))) return false
  const leftT = dx === 0 ? 0 : (plot.x - x1) / dx
  const rightT = dx === 0 ? 1 : (right - x1) / dx
  const topT = dy === 0 ? 0 : (plot.y - y1) / dy
  const bottomT = dy === 0 ? 1 : (bottom - y1) / dy
  const start = Math.max(0, Math.min(leftT, rightT), Math.min(topT, bottomT))
  const end = Math.min(1, Math.max(leftT, rightT), Math.max(topT, bottomT))
  if (start > end) return false
  output[at] = x1 + dx * start
  output[at + 1] = y1 + dy * start
  output[at + 2] = x1 + dx * end
  output[at + 3] = y1 + dy * end
  return true
}
