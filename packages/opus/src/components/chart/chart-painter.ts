import type { ChartFrame, ChartFrameBatch } from '@sectile/chart/frame'
import type { ChartAxisLayout, ChartPlotRect } from '@sectile/chart/layout'
import type { InjectionKey } from 'vue'
import type { ChartEmphasisGroup } from './chart-emphasis'
import type { ChartFormats } from './chart-format'
import type { ChartID } from './chart-data'
import type { ChartPaintStyle } from './chart-paint.style'
import { chartStyleNumber, type ChartMarkStyles, type ChartPointStyle } from './chart.style'

export type ChartTickFormatter = (value: string | number, axis: ChartAxisLayout['axis']) => string | undefined
export type ChartGrid = 'auto' | 'x' | 'y' | 'both' | 'none'
export type ChartGridOpacity = Readonly<{ x: number; y: number; categorical: number }>
export type ChartTextContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
/** What the ticks of each axis say. */
export type ChartTickTexts = ReadonlyMap<ChartID, ReadonlyMap<string | number, { readonly label: string; readonly squeezable: boolean }>>

/** `inspect` marks a member of the group a shared tooltip describes. */
export type ChartMarkEmphasis = 'hover' | 'active' | 'selected' | 'inspect' | undefined
type PaintLayer = NonNullable<ChartFrame['definition']>['layers'][number]

/** One paint of a chart, with what holds for all of its marks. */
export interface ChartPaint {
  readonly context: CanvasRenderingContext2D
  readonly frame: ChartFrame
  readonly style: ChartPaintStyle
  readonly plot: ChartPlotRect | undefined
  /** How far the marks have appeared, from 0 to 1 and linear in time. */
  readonly progress: number
  /** The progress of marks that fade in, and of marks that sweep in with a gentle start and finish. */
  readonly fade: number
  readonly sweep: number
  /** The part of the plot that a sweep has reached, while there is one. */
  readonly swept: Path2D | undefined
  readonly group: ChartEmphasisGroup | undefined
}

/** The marks of one batch. The canvas is clipped to the plot, except for lines, and has their color and opacity. */
export interface ChartMarks<Batch extends ChartFrameBatch = ChartFrameBatch> {
  readonly batch: Batch
  readonly layer: PaintLayer | undefined
  readonly series: ChartID | undefined
  readonly color: string
  readonly opacity: number
  /** The other series recede for this one. */
  readonly focused: boolean
  readonly highlight: ((mark: number) => ChartMarkEmphasis) | undefined
  readonly datumAt: (mark: number) => ChartID | undefined
  readonly datumStyle: ((mark: number) => ChartMarkStyles | undefined) | undefined
}

export type ChartMarkPainter<Batch extends ChartFrameBatch = ChartFrameBatch> = (paint: ChartPaint, marks: ChartMarks<Batch>) => void

/** Paints what a chart shows around its marks. */
export interface ChartGuidePainter {
  paintGrid(context: CanvasRenderingContext2D, frame: ChartFrame, look: {
    readonly style: ChartPaintStyle
    readonly grid: ChartGrid
    readonly opacity: ChartGridOpacity
  }): void
  /** Returns the texts of the ticks for the next frame, where a tick that leaves keeps the one it has. */
  paintAxes(context: ChartTextContext, frame: ChartFrame, look: {
    readonly style: ChartPaintStyle
    readonly formats: ChartFormats
    readonly formatTick: ChartTickFormatter | undefined
    /** The titles of the axes are elements beside the canvas. */
    readonly titled: boolean
    readonly written: ChartTickTexts | undefined
  }): ChartTickTexts | undefined
}

/**
 * What a chart can draw. A chart that names its kind brings the painters of its own marks and guides, and the chart that
 * shows any layer brings every one.
 */
export interface ChartPainters {
  readonly marks: {
    readonly [Type in ChartFrameBatch['type']]?: ChartMarkPainter<Extract<ChartFrameBatch, { type: Type }>>
  } & {
    /** The bodies and wicks of candles, which are rectangles and lines to the chart. */
    readonly candle?: ChartMarkPainter
  }
  readonly guides: readonly ChartGuidePainter[]
}

export const chartPaintersKey: InjectionKey<ChartPainters> = Symbol('chartPainters')

/** Extra radius of a point in the inspected group, in CSS pixels. */
export const chartInspectedPointGrowth = 1.5

export function intersectsChartPlot(plot: ChartPlotRect | undefined, x: number, y: number, width: number, height: number) {
  return !plot || (x + width > plot.x && x < plot.x + plot.width && y + height > plot.y && y < plot.y + plot.height)
}

/** The color the chart gave one mark of a batch. */
export function chartBatchColor(colors: Uint8Array | undefined, mark: number) {
  const at = mark * 4
  if (colors && at + 3 < colors.length) return `rgba(${colors[at]}, ${colors[at + 1]}, ${colors[at + 2]}, ${colors[at + 3]! / 255})`
  return undefined
}

export function outlineChartMark(context: CanvasRenderingContext2D, style: ChartPaintStyle, outline: {
  readonly stroke?: string | undefined
  readonly width?: number | undefined
  readonly defaultWidth: number
  /** The color without a stroke of its own. The surface of the chart by default. */
  readonly color?: string
  readonly path?: Path2D | undefined
}) {
  const lineWidth = chartStyleNumber(outline.width, outline.defaultWidth)
  if (!lineWidth) return
  context.lineWidth = lineWidth
  context.strokeStyle = style.ink(outline.stroke, outline.color ?? style.colors.surface)
  if (outline.path) context.stroke(outline.path)
  else context.stroke()
}

/** Adds a point to the path of the canvas. A shape of its own path is returned instead. */
export function traceChartPoint(context: CanvasRenderingContext2D, style: ChartPaintStyle, point: {
  readonly x: number
  readonly y: number
  readonly radius: number
  readonly shape: ChartPointStyle['shape']
}) {
  const { x, y, radius, shape } = point
  if (shape && typeof shape === 'object') {
    let original = style.pointPaths.get(shape.path)
    if (!original) style.pointPaths.set(shape.path, original = new Path2D(shape.path))
    const transformed = new Path2D()
    transformed.addPath(original, { a: radius, d: radius, e: x, f: y })
    return transformed
  } else if (shape === 'square') {
    context.rect(x - radius, y - radius, radius * 2, radius * 2)
  } else if (shape === 'diamond') {
    context.moveTo(x, y - radius)
    context.lineTo(x + radius, y)
    context.lineTo(x, y + radius)
    context.lineTo(x - radius, y)
    context.closePath()
  } else if (shape === 'triangle') {
    context.moveTo(x, y - radius)
    context.lineTo(x + radius, y + radius)
    context.lineTo(x - radius, y + radius)
    context.closePath()
  } else {
    context.moveTo(x + radius, y)
    context.arc(x, y, radius, 0, Math.PI * 2)
  }
  return undefined
}

export function emphasizeChartMark(context: CanvasRenderingContext2D, style: ChartPaintStyle, emphasis: ChartMarkEmphasis, path?: Path2D) {
  // Inspected points grow where they are painted; other inspected marks keep their look.
  if (!emphasis || emphasis === 'inspect') return
  const { colors } = style
  const opacity = context.globalAlpha
  context.save()
  if (path) context.clip(path)
  else context.clip()
  if (emphasis === 'hover') {
    context.fillStyle = colors.surface
    context.globalAlpha = opacity * 0.22
    if (path) context.fill(path)
    else context.fill()
    context.globalAlpha = opacity * 0.65
    context.strokeStyle = colors.focus
    context.lineWidth = 1.5
    if (path) context.stroke(path)
    else context.stroke()
  } else {
    context.strokeStyle = colors.surface
    context.lineWidth = emphasis === 'active' ? 3 : 4.5
    if (path) context.stroke(path)
    else context.stroke()
    context.strokeStyle = colors.focus
    context.lineWidth = emphasis === 'active' ? 1.25 : 2
    if (path) context.stroke(path)
    else context.stroke()
  }
  context.restore()
}
