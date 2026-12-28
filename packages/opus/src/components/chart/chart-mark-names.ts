import { getChartFrameDatumID, type ChartFrame, type ChartFrameBatch } from '@sectile/chart/frame'
import { CHART_ARC_STRIDE, CHART_RECTANGLE_STRIDE, type ChartProjection } from '@sectile/chart/projection'
import { fitChartText } from './chart-axis-text'
import { chartMarkDetails, type ChartMarkDetails } from './chart-mark-details'
import type { ChartPaintStyle } from './chart-paint.style'
import type { ChartTextContext } from './chart-painter'
import { treemapHeader } from './chart-treemap'
import type { ChartID } from './chart-data'

/** Where a name goes on a mark, how wide it can be there, and whether the mark has the room for it. */
interface NamePlace {
  readonly x: number
  readonly y: number
  readonly room: number
  readonly fits: boolean
  readonly align: CanvasTextAlign
}

/**
 * How present a name is, from 0 to 1, which shows it from one half on. It is negative for a name before its mark, so a
 * name that changes sides vanishes on one side before it appears on the other.
 */
type NameShare = number

interface NamedMark {
  readonly id: ChartID
  readonly mark: number
  readonly batch: Extract<ChartFrameBatch, { type: 'rectangle' | 'arc' }>
  readonly details: ChartMarkDetails
}

export interface ChartMarkNames {
  /** Starts a motion from the names last painted to those of `target`. */
  move(target: ChartProjection): void
  /** Paints the names at the marks of a frame. `reveal` tells how far the marks of a chart have appeared. */
  paint(context: ChartTextContext, frame: ChartFrame, look: { readonly style: ChartPaintStyle; readonly reveal: number }): void
}

/** Names the marks of a hierarchy or a flow, on their way as well as at rest. */
export function createChartMarkNames(): ChartMarkNames {
  let painted = new Map<ChartID, NameShare>()
  let motion: { readonly from: ReadonlyMap<ChartID, NameShare>; readonly to: ReadonlyMap<ChartID, NameShare> } | undefined

  function shareInMotion({ id, batch, details }: NamedMark, progress: number) {
    // A node that joins or leaves fades with its name, while a slice or a tile opens and closes.
    const missing = batch.type === 'arc' || details.tile ? 0 : undefined
    const from = motion?.from.get(id) ?? missing
    const to = motion?.to.get(id) ?? missing
    return (from ?? to ?? 0) + ((to ?? from ?? 0) - (from ?? to ?? 0)) * progress
  }

  return {
    move(target) {
      motion = { from: painted, to: new Map(Array.from(namedMarks(target), named => [named.id, shareAtRest(named, target.viewport)])) }
    },
    paint(context, frame, { style, reveal }) {
      painted = new Map()
      const { textHeight } = style
      const lineHeight = textHeight * 1.5
      const family = style.font.slice(style.font.indexOf('px ') + 3)
      let weight: number | undefined
      context.save()
      context.textBaseline = 'middle'
      for (const named of namedMarks(frame)) {
        const { id, mark, batch, details } = named
        const share = frame.progress === undefined ? shareAtRest(named, frame.viewport) : shareInMotion(named, frame.progress)
        painted.set(id, share)
        const alpha = Math.max(0, 2 * Math.abs(share) - 1) * (batch.batchOpacity ?? 1) * (batch.markOpacity?.[mark] ?? 1) * reveal
        if (alpha <= 0) continue
        const { x, y, room, align } = placeName(named, frame.viewport, share < 0)
        const nextWeight = details.tile?.group ? 750 : 600
        if (weight !== nextWeight) context.font = `${weight = nextWeight} ${textHeight}px ${family}`
        const chip = batch.type === 'arc'
        const name = fitChartText(context, details.label, chip ? room - 8 : room)
        // A closing slice can leave room for the dots alone, which name nothing.
        if (!name || name.text === '…') continue
        context.globalAlpha = alpha
        if (chip) {
          context.fillStyle = style.nameChip
          context.beginPath()
          context.roundRect(x - name.width / 2 - 4, y - lineHeight / 2 - 2, name.width + 8, lineHeight + 4, 4)
          context.fill()
        }
        context.fillStyle = style.nameColor
        context.textAlign = align
        context.fillText(name.text, x, y)
      }
      context.restore()
    },
  }
}

function* namedMarks(frame: ChartFrame): Generator<NamedMark> {
  for (const batch of frame.batches) {
    if (batch.type !== 'rectangle' && batch.type !== 'arc') continue
    const marks = chartMarkDetails(batch.departing ?? frame)
    if (!marks) continue
    for (let mark = 0; mark < batch.identityIndices.length; mark++) {
      const id = getChartFrameDatumID(frame, batch, mark)
      const details = id === undefined ? undefined : marks.get(id)
      if (id !== undefined && details?.label) yield { id, mark, batch, details }
    }
  }
}

function shareAtRest(named: NamedMark, viewport: ChartFrame['viewport']): NameShare {
  const { batch, mark, details } = named
  const offset = mark * CHART_RECTANGLE_STRIDE
  // The nodes of a flow in the right half have their names before them, so the names stay inside the chart.
  const before = batch.type === 'rectangle' && !details.tile && batch.rectangles[offset]! + batch.rectangles[offset + 2]! / 2 > viewport.width / 2
  return placeName(named, viewport, before).fits ? before ? -1 : 1 : 0
}

function placeName({ batch, mark, details }: NamedMark, viewport: ChartFrame['viewport'], before: boolean): NamePlace {
  if (batch.type === 'arc') {
    const offset = mark * CHART_ARC_STRIDE
    const [x, y, inner, outer, start, end] = batch.arcs.subarray(offset, offset + CHART_ARC_STRIDE) as unknown as [number, number, number, number, number, number]
    const radius = (inner + outer) / 2
    const angle = (start + end) / 2
    const room = Math.min(100, radius * (end - start), (outer - inner) * 1.7)
    return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius, room, fits: outer - inner >= 22 && room >= 38, align: 'center' }
  }
  const offset = mark * CHART_RECTANGLE_STRIDE
  const [x, y, width, height] = batch.rectangles.subarray(offset, offset + CHART_RECTANGLE_STRIDE) as unknown as [number, number, number, number]
  if (details.tile) {
    const line = details.tile.group ? treemapHeader({ width, height }) : Math.min(height, 28)
    return { x: x + 9, y: y + line / 2, room: width - 18, fits: width >= 35 && height >= 22 && line >= 16, align: 'left' }
  }
  return { x: before ? x - 6 : x + width + 6, y: y + height / 2, room: Math.min(120, viewport.width / 5), fits: height >= 22, align: before ? 'right' : 'left' }
}
