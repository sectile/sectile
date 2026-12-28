import type { ChartFrameBatch } from '@sectile/chart/frame'
import { CHART_RECTANGLE_STRIDE } from '@sectile/chart/projection'
import { chartGroupRecededOpacity } from '../chart-emphasis'
import { chartMarkDetails, chartOwnColors } from '../chart-mark-details'
import { chartBatchColor, emphasizeChartMark, intersectsChartPlot, outlineChartMark, type ChartMarkPainter, type ChartMarks,
  type ChartPaint } from '../chart-painter'
import { chartMarkStyle, chartStepInset, chartStyleNumber, mergeChartMarkStyle, type ChartBarStyle } from '../chart.style'

export type ChartRectangleBatch = Extract<ChartFrameBatch, { type: 'rectangle' }>
export type ChartRectanglePainter = ChartMarkPainter<ChartRectangleBatch>
type RectangleKind = 'bar' | 'box' | 'interval' | 'node' | 'tile'

export interface ChartRectangle {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

interface RectangleMark {
  readonly mark: number
  /** Where the chart has the mark. */
  readonly place: ChartRectangle
  readonly style: ChartBarStyle | undefined
  /** The style of this mark alone. */
  readonly own: ChartBarStyle | undefined
}

/** Visits the rectangles that show, each with its style and with its opacity on the canvas. */
export function forEachChartRectangle(
  { context, style, group }: ChartPaint,
  { batch, series, datumAt, datumStyle }: ChartMarks<ChartRectangleBatch>,
  marks: { readonly kind: RectangleKind; readonly opacity: number; readonly flat?: boolean; readonly order?: readonly number[] | undefined },
  visit: (mark: RectangleMark) => void,
) {
  const { rectangles, markOpacity } = batch
  const base = chartMarkStyle(style.options, marks.kind, series)
  const count = rectangles.length / CHART_RECTANGLE_STRIDE
  for (let place = 0; place < count; place++) {
    const mark = marks.order?.[place] ?? place
    const index = mark * CHART_RECTANGLE_STRIDE
    const width = rectangles[index + 2]!
    const height = rectangles[index + 3]!
    if (width <= 0 || (height <= 0 && !marks.flat)) continue
    const own = datumStyle?.(mark)?.[marks.kind]
    const merged = mergeChartMarkStyle<ChartBarStyle>(base, own)
    const strength = (markOpacity?.[mark] ?? 1) * chartStyleNumber(merged?.opacity, 1, 1)
      * (group && !group.ids.has(datumAt(mark)!) ? chartGroupRecededOpacity : 1)
    if (strength <= 0) continue
    context.globalAlpha = marks.opacity * strength
    visit({ mark, place: { x: rectangles[index]!, y: rectangles[index + 1]!, width, height }, style: merged, own })
  }
}

/** Starts the path of a rectangle that lies in the plot, and tells whether there is one. */
export function traceChartRectangle({ context, plot }: ChartPaint, { x, y, width, height }: ChartRectangle, radius: number | number[]) {
  if (!width || !height || !intersectsChartPlot(plot, x, y, width, height)) return false
  context.beginPath()
  context.roundRect(x, y, width, height, radius)
  return true
}

/** Fills the traced rectangle with its own color. */
export function fillChartRectangle(
  { context, style }: ChartPaint, { highlight }: ChartMarks<ChartRectangleBatch>, { mark, style: rectangle }: RectangleMark, color: string,
) {
  context.fillStyle = style.ink(rectangle?.fill, color)
  context.fill()
  outlineChartMark(context, style, { stroke: rectangle?.stroke, width: rectangle?.strokeWidth, defaultWidth: rectangle?.stroke ? 1 : 0 })
  emphasizeChartMark(context, style, highlight?.(mark))
}

/** Fills the traced rectangle with a share of its color, so that text and lines on it can be read. */
function tintRectangle(
  { context, style }: ChartPaint, { highlight }: ChartMarks<ChartRectangleBatch>, { mark, style: rectangle }: RectangleMark, color: string,
  tones: { readonly fill: number; readonly border: number },
) {
  const { surface } = style.colors
  const fill = style.ink(rectangle?.fill, color)
  context.fillStyle = rectangle?.fill ? fill : `color-mix(in oklab, ${fill} ${tones.fill}%, ${surface})`
  context.fill()
  outlineChartMark(context, style, { stroke: rectangle?.stroke, width: rectangle?.strokeWidth, defaultWidth: 1,
    color: `color-mix(in oklab, ${fill} ${tones.border}%, ${surface})` })
  emphasizeChartMark(context, style, highlight?.(mark))
}

/** The spans of an interval chart. */
export const paintIntervals: ChartRectanglePainter = (paint, marks) => {
  forEachChartRectangle(paint, marks, { kind: 'interval', opacity: marks.opacity * paint.fade }, rectangle => {
    const { place, style } = rectangle
    const inset = chartStepInset(place.height, style, 'interval')
    const span = { ...place, y: place.y + inset, height: place.height - inset * 2 }
    if (traceChartRectangle(paint, span, chartStyleNumber(style?.cornerRadius, 6))) tintRectangle(paint, marks, rectangle, marks.color, { fill: 29, border: 48 })
  })
}

/** The boxes of a distribution. */
export const paintBoxes: ChartRectanglePainter = (paint, marks) => {
  const { context, style } = paint
  const colors = style.customPalette || style.kind === 'distribution' ? undefined : marks.batch.colors
  forEachChartRectangle(paint, marks, { kind: 'box', opacity: marks.opacity * paint.fade }, ({ mark, place, style: box }) => {
    if (!traceChartRectangle(paint, place, chartStyleNumber(box?.cornerRadius, 2))) return
    const fill = style.ink(box?.fill, chartBatchColor(colors, mark) ?? marks.color)
    const emphasis = marks.highlight?.(mark)
    // A tinted body keeps the median stroke, drawn in the series color, readable inside the box.
    // The pointed box deepens its tint instead of taking a focus ring, which stays for the keyboard cursor.
    const pointed = emphasis === 'active'
    context.fillStyle = box?.fill ? fill : `color-mix(in oklab, ${fill} ${pointed ? 38 : 20}%, ${style.colors.surface})`
    context.fill()
    outlineChartMark(context, style, { stroke: box?.stroke, width: box?.strokeWidth, defaultWidth: pointed ? 2 : 1.5, color: fill })
    if (!pointed) emphasizeChartMark(context, style, emphasis)
  })
}

/** The tiles of a treemap, each in the color of its branch. */
export const paintTiles: ChartRectanglePainter = (paint, marks) => {
  const { options, ink } = paint.style
  const details = chartMarkDetails(marks.batch.departing ?? paint.frame)
  const ownColor = chartOwnColors(paint, marks)
  forEachChartRectangle(paint, marks, { kind: 'tile', opacity: marks.opacity * paint.fade }, rectangle => {
    const { mark, place, style } = rectangle
    if (!traceChartRectangle(paint, place, chartStyleNumber(style?.cornerRadius, 8))) return
    const tile = details?.get(marks.datumAt(mark)!)?.tile
    const color = ink(tile && options?.byID?.get(tile.branch)?.tile?.fill, ownColor(mark))
    tintRectangle(paint, marks, rectangle, color, tile?.group ? { fill: 11, border: 58 } : { fill: 24, border: 42 })
  })
}

/** The nodes of a flow, and rectangles of which the chart tells no kind. */
export const paintNodes: ChartRectanglePainter = (paint, marks) => {
  const { customPalette, kind } = paint.style
  const colors = customPalette ? undefined : marks.batch.colors
  forEachChartRectangle(paint, marks, { kind: kind === 'sankey' ? 'node' : 'box', opacity: marks.opacity * paint.fade }, rectangle => {
    const { mark, place, style } = rectangle
    if (traceChartRectangle(paint, place, chartStyleNumber(style?.cornerRadius, 0))) {
      fillChartRectangle(paint, marks, rectangle, chartBatchColor(colors, mark) ?? marks.color)
    }
  })
}
