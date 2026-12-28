import { getChartFrameDefinition } from '@sectile/chart/frame'
import { getChartDatumInfo } from '@sectile/chart/model'
import { CHART_RECTANGLE_STRIDE } from '@sectile/chart/projection'
import { chartGroupRecededOpacity } from '../chart-emphasis'
import type { ChartID } from '../chart-data'
import { emphasizeChartMark, intersectsChartPlot, outlineChartMark, type ChartMarkPainter } from '../chart-painter'
import { chartMarkStyle, chartStyleNumber, mergeChartMarkStyle } from '../chart.style'

type ChartModel = Parameters<typeof getChartDatumInfo>[0]
const candleDirections = new WeakMap<object, Map<ChartID, boolean>>()

/** Whether a candle closes at or above its open, cached per model so painting reads each candle once. */
function candleRises(model: ChartModel | undefined, id: ChartID) {
  if (!model) return true
  let rises = candleDirections.get(model)
  if (!rises) candleDirections.set(model, rises = new Map())
  let rise = rises.get(id)
  if (rise === undefined) {
    const prices = getChartDatumInfo(model, id)?.prices
    rises.set(id, rise = !prices || prices[3] >= prices[0])
  }
  return rise
}

/** The candle bodies or wicks the chart owner projected, colored by direction. */
export const paintCandles: ChartMarkPainter = ({ context, frame, style, plot, swept, group }, marks) => {
  const { batch, opacity, highlight, datumAt } = marks
  const { rise, fall, options, ink } = style
  const base = chartMarkStyle(options, 'candle', 'candles')
  const model = getChartFrameDefinition(frame, batch)?.model
  if (swept) context.clip(swept)
  const candleAt = (mark: number) => {
    const id = datumAt(mark)!
    const candle = mergeChartMarkStyle(base, options?.byID?.get(id)?.candle)
    // A candle on its way between two directions has the color of the body it shows now.
    const rises = batch.turning?.get(mark) ?? candleRises(model, id)
    const strength = opacity * (batch.markOpacity?.[mark] ?? 1) * chartStyleNumber(candle?.opacity, 1, 1)
      * (group && !group.ids.has(id) ? chartGroupRecededOpacity : 1)
    return { candle, strength, color: ink(candle?.fill, rises ? rise : fall) }
  }
  if (batch.type === 'polyline') {
    // The wicks of a chart at rest end at its plot. On their way they also cross its edge.
    if (plot && frame.progress !== undefined) {
      const overflow = chartStyleNumber(base?.wickWidth, 1) / 2
      const wickClip = new Path2D()
      wickClip.rect(plot.x - overflow, plot.y, plot.width + overflow * 2, plot.height)
      context.clip(wickClip)
    }
    const segments = batch.draw?.segments
    const endpoints = batch.draw?.endpoints
    if (!segments || !endpoints) return
    for (let segment = 0; segment * 4 < segments.length; segment++) {
      const { candle, strength, color } = candleAt(endpoints[segment * 2]!)
      const wick = chartStyleNumber(candle?.wickWidth, 1)
      if (strength <= 0 || !wick) continue
      context.globalAlpha = strength
      context.beginPath()
      context.moveTo(segments[segment * 4]!, segments[segment * 4 + 1]!)
      context.lineTo(segments[segment * 4 + 2]!, segments[segment * 4 + 3]!)
      outlineChartMark(context, style, { stroke: candle?.wickStroke, width: wick, defaultWidth: 1, color })
    }
    return
  }
  if (batch.type !== 'rectangle') return
  const { rectangles } = batch
  for (let mark = 0; mark * CHART_RECTANGLE_STRIDE < rectangles.length; mark++) {
    const offset = mark * CHART_RECTANGLE_STRIDE
    const width = rectangles[offset + 2]!
    const body = rectangles[offset + 3]!
    const { candle, strength, color } = candleAt(mark)
    if (strength <= 0 || width <= 0) continue
    // A candle that opens at its close still shows a thin body.
    const height = Math.max(1.25, body)
    const x = rectangles[offset]!
    const y = rectangles[offset + 1]! - (height - body) / 2
    if (!intersectsChartPlot(plot, x, y, width, height)) continue
    context.globalAlpha = strength
    context.fillStyle = color
    context.beginPath()
    const radius = chartStyleNumber(candle?.cornerRadius, 0)
    if (radius) context.roundRect(x, y, width, height, radius)
    else context.rect(x, y, width, height)
    context.fill()
    outlineChartMark(context, style, { stroke: candle?.stroke, width: candle?.strokeWidth, defaultWidth: candle?.stroke ? 1 : 0 })
    emphasizeChartMark(context, style, highlight?.(mark))
  }
}
