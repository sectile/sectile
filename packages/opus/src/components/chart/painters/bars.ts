import { getChartFrameDatumID, getChartFrameDefinition, type ChartFrame, type ChartFrameBatch } from '@sectile/chart/frame'
import type { ChartPlotRect } from '@sectile/chart/layout'
import { CHART_RECTANGLE_STRIDE, getChartDataBatch } from '@sectile/chart/projection'
import { chartBatchColor, intersectsChartPlot, type ChartMarks, type ChartPaint } from '../chart-painter'
import { barBaseline, chartRevealProgress } from '../chart.motion'
import { chartBarSpan, chartBodySpan, chartMarkStyle, chartStyleNumber } from '../chart.style'
import { fillChartRectangle, forEachChartRectangle, traceChartRectangle, type ChartRectanglePainter } from './rectangles'

const joinBarStart = 1
const joinBarEnd = 2

function barValueZero(frame: ChartFrame, batch: ChartFrameBatch, layer: ChartMarks['layer'], horizontal: boolean) {
  const data = getChartDataBatch(frame, batch)
  const axisID = horizontal ? data?.xAxisID ?? layer?.xAxis : data?.yAxisID ?? layer?.yAxis
  const axes = frame.layout?.axes
  const valueAxis = axes?.find(({ axis }) => axis.id === axisID)
    ?? axes?.find(({ axis }) => axis.orientation === (horizontal ? 'x' : 'y'))
  return valueAxis?.geometryScale.normalize(0)
}

function revealBarStart(start: number, size: number, zero: number | null | undefined, horizontal: boolean, progress: number) {
  return start + (barBaseline(start, size, zero, horizontal) - start) * (1 - progress)
}

// Where a bar's category sits along its axis, so bars rise in reading order.
function barRevealOffset(plot: ChartPlotRect, x: number, y: number, width: number, height: number, horizontal: boolean) {
  return horizontal ? (y + height / 2 - plot.y) / plot.height : (x + width / 2 - plot.x) / plot.width
}

type BarJoins = ReadonlyMap<ChartFrameBatch, Uint8Array>

/** The sides on which each bar of a stack touches the next one, across the batches of a frame. */
function findBarJoins({ frame, style: { options: styles }, progress }: ChartPaint, plot: ChartPlotRect): BarJoins {
  type Segment = { start: number; end: number; joins: Uint8Array; mark: number }
  const stacks = new Map<string, Map<string, Segment[]>>()
  const joinsByBatch = new Map<ChartFrameBatch, Uint8Array>()

  for (const batch of frame.batches) {
    if (batch.type !== 'rectangle' || (batch.batchOpacity ?? 1) <= 0) continue
    const layer = getChartFrameDefinition(frame, batch)?.layers[batch.layerIndex]
    if (layer?.kind !== 'bar' || typeof layer.barPlacement !== 'object') continue

    const horizontal = batch.hit === 'category-y'
    const stackKey = JSON.stringify([layer.xAxis, layer.yAxis, horizontal, layer.barPlacement.stack])
    let bands = stacks.get(stackKey)
    if (!bands) stacks.set(stackKey, bands = new Map())
    const joins = new Uint8Array(batch.rectangles.length / CHART_RECTANGLE_STRIDE)
    joinsByBatch.set(batch, joins)
    const zero = progress < 1 ? barValueZero(frame, batch, layer, horizontal) : undefined
    const barStyle = chartMarkStyle(styles, 'bar', layer.id)

    for (let mark = 0; mark < joins.length; mark++) {
      if ((batch.markOpacity?.[mark] ?? 1) <= 0) continue
      const id = styles?.byID?.size ? getChartFrameDatumID(frame, batch, mark) : undefined
      const opacity = (id === undefined ? undefined : styles?.byID?.get(id)?.bar?.opacity) ?? barStyle?.opacity
      if (opacity === 0) continue
      const index = mark * CHART_RECTANGLE_STRIDE
      const x = batch.rectangles[index]!
      const y = batch.rectangles[index + 1]!
      const width = batch.rectangles[index + 2]!
      const height = batch.rectangles[index + 3]!
      if (width <= 0 || height <= 0 || !intersectsChartPlot(plot, x, y, width, height)) continue

      const position = horizontal ? x : y
      const size = horizontal ? width : height
      const reveal = progress < 1 ? chartRevealProgress(progress, barRevealOffset(plot, x, y, width, height, horizontal)) : 1
      const start = reveal < 1 ? revealBarStart(position, size, zero, horizontal, reveal) : position
      const bandKey = horizontal ? `${y}:${height}` : `${x}:${width}`
      let segments = bands.get(bandKey)
      if (!segments) bands.set(bandKey, segments = [])
      segments.push({ start, end: start + size * reveal, joins, mark })
    }
  }

  for (const bands of stacks.values()) {
    for (const segments of bands.values()) {
      segments.sort((a, b) => a.start - b.start)
      for (let index = 1; index < segments.length; index++) {
        const previous = segments[index - 1]!
        const next = segments[index]!
        // Float32 coordinates and sizes can round separately at a shared edge.
        if (Math.abs(previous.end - next.start) > 0.001) continue
        previous.joins[previous.mark]! |= joinBarEnd
        next.joins[next.mark]! |= joinBarStart
      }
    }
  }

  return joinsByBatch
}

/** The bars of a stack lie in several batches, so the joins are found once for each paint. */
const paintedJoins = new WeakMap<ChartPaint, BarJoins>()

function barJoins(paint: ChartPaint, plot: ChartPlotRect) {
  let joins = paintedJoins.get(paint)
  if (!joins) paintedJoins.set(paint, joins = findBarJoins(paint, plot))
  return joins
}

function joinedBarRadii(radius: number, joins: number, horizontal: boolean) {
  const start = joins & joinBarStart ? 0 : radius
  const end = joins & joinBarEnd ? 0 : radius
  return horizontal ? [start, end, end, start] : [start, start, end, end]
}

/** Bars beside or on top of one another, and the bars of a histogram. */
export const paintBars: ChartRectanglePainter = (paint, marks) => {
  const { frame, plot, progress, style: { customPalette, histogram, kind, options } } = paint
  const { batch, layer } = marks
  if (!plot) return
  const axes = frame.layout?.axes
  const horizontal = batch.hit ? batch.hit === 'category-y' : axes?.find(({ axis }) => axis.orientation === 'y')?.axis.scale === 'categorical'
  const stacked = typeof layer?.barPlacement === 'object'
  const colors = customPalette || kind === 'distribution' || layer ? undefined : batch.colors
  const zero = progress < 1 ? barValueZero(frame, batch, layer, horizontal) : undefined
  const categoryScale = layer?.barSlot || layer?.barBodies
    ? axes?.find(({ axis }) => axis.id === (horizontal ? layer.yAxis : layer.xAxis))?.geometryScale : undefined
  const categoryStep = categoryScale ? (categoryScale.normalize(1) ?? 0) - (categoryScale.normalize(0) ?? 0) : 0
  const slotSize = layer?.barBodies ? Math.abs(categoryStep) / layer.barBodies.slots.length : 0
  const joins = stacked ? barJoins(paint, plot).get(batch) : undefined
  forEachChartRectangle(paint, marks, { kind: 'bar', opacity: marks.opacity }, rectangle => {
    const { mark, place, style, own } = rectangle
    let { x, y, width, height } = place
    const sized = own && ('widthRatio' in own || 'maxWidth' in own)
    const [start, thickness] = layer?.barBodies
      ? chartBodySpan(horizontal ? y : x, horizontal ? height : width, slotSize, sized && !stacked ? style : undefined)
      : chartBarSpan(horizontal ? y : x, horizontal ? height : width, stacked ? options?.bar : style,
        { adjoining: histogram, slot: layer?.barSlot, ascending: categoryStep >= 0 })
    if (horizontal) [y, height] = [start, thickness]
    else [x, width] = [start, thickness]
    if (progress < 1) {
      const reveal = chartRevealProgress(progress, barRevealOffset(plot, place.x, place.y, place.width, place.height, horizontal))
      if (reveal <= 0) return
      if (horizontal) {
        x = revealBarStart(x, width, zero, true, reveal)
        width *= reveal
      } else {
        y = revealBarStart(y, height, zero, false, reveal)
        height *= reveal
      }
    }
    const radius = chartStyleNumber(style?.cornerRadius, histogram ? 2 : 4)
    const joined = joins?.[mark]
    if (traceChartRectangle(paint, { x, y, width, height }, joined ? joinedBarRadii(radius, joined, horizontal) : radius)) {
      fillChartRectangle(paint, marks, rectangle, chartBatchColor(colors, mark) ?? marks.color)
    }
  })
}
