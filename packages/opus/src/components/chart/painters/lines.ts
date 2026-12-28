import type { ChartFrameBatch } from '@sectile/chart/frame'
import type { ChartPlotRect } from '@sectile/chart/layout'
import { CHART_POINT_STRIDE, getChartDataBatch } from '@sectile/chart/projection'
import { chartFocusedLineWidth } from '../chart-emphasis'
import { chartBatchColor, chartInspectedPointGrowth, emphasizeChartMark, intersectsChartPlot, outlineChartMark, traceChartPoint,
  type ChartMarkPainter, type ChartMarks, type ChartPaint } from '../chart-painter'
import { chartDash, chartMarkStyle, chartStyleNumber, mergeChartMarkStyle } from '../chart.style'

type LineBatch = Extract<ChartFrameBatch, { type: 'polyline' }>
type LineArea = { baseline: number; fill: string; opacity: number }

function paintLineRange(
  context: CanvasRenderingContext2D,
  positions: Float32Array,
  start: number,
  end: number,
  area: LineArea | undefined,
  stroke: boolean,
) {
  context.beginPath()
  context.moveTo(positions[start]!, positions[start + 1]!)
  for (let index = start + CHART_POINT_STRIDE; index < end; index += CHART_POINT_STRIDE) {
    context.lineTo(positions[index]!, positions[index + 1]!)
  }
  if (stroke) context.stroke()
  if (!area) return

  context.lineTo(positions[end - CHART_POINT_STRIDE]!, area.baseline)
  context.lineTo(positions[start]!, area.baseline)
  context.closePath()
  fillLineArea(context, area)
}

function fillLineArea(context: CanvasRenderingContext2D, area: LineArea) {
  context.save()
  const gradient = context.createLinearGradient(0, 0, 0, context.canvas.clientHeight)
  gradient.addColorStop(0, area.fill)
  gradient.addColorStop(1, 'transparent')
  context.fillStyle = gradient
  context.globalAlpha = area.opacity
  context.fill()
  context.restore()
}

/** The share of the way between two places after which a line has reached one side of the plot. */
function plotEntry(from: number, to: number, start: number, size: number) {
  const edge = from < start ? start : from > start + size ? start + size : from
  return edge === from ? 0 : (edge - from) / (to - from)
}

function paintLine(
  context: CanvasRenderingContext2D,
  batch: LineBatch,
  plot: ChartPlotRect | undefined,
  area: LineArea | undefined,
  segmentColors: Uint8Array | undefined,
  stroke: boolean,
  dashed: boolean,
) {
  if (batch.draw) {
    const { endpoints, segments } = batch.draw
    const base = context.strokeStyle
    const opacity = context.globalAlpha
    if (stroke) {
      let activeColor: typeof base | undefined
      let activeShare = 1
      for (let index = 0; index < segments.length; index += 4) {
        const color = chartBatchColor(segmentColors, index / 4) ?? base
        const share = batch.markOpacity?.[endpoints[index / 2]!] ?? 1
        const samePath = color === activeColor && share === activeShare
        if (!samePath) {
          if (activeColor !== undefined) context.stroke()
          context.strokeStyle = activeColor = color
          context.globalAlpha = opacity * (activeShare = share)
          context.beginPath()
        }
        if (!samePath || segments[index] !== segments[index - 2] || segments[index + 1] !== segments[index - 1]) {
          context.moveTo(segments[index]!, segments[index + 1]!)
        }
        context.lineTo(segments[index + 2]!, segments[index + 3]!)
      }
      if (activeColor !== undefined) context.stroke()
      context.globalAlpha = opacity
    }
    if (area) {
      context.beginPath()
      for (let index = 0; index < segments.length; index += 4) {
        const x1 = segments[index]!, y1 = segments[index + 1]!
        const x2 = segments[index + 2]!, y2 = segments[index + 3]!
        if (x1 === x2) continue
        context.moveTo(x1, area.baseline)
        context.lineTo(x1, y1)
        context.lineTo(x2, y2)
        context.lineTo(x2, area.baseline)
        context.closePath()
      }
      fillLineArea(context, area)
    }
    return
  }
  const { offsets, positions } = batch
  for (let segment = 0; segment + 1 < offsets.length; segment++) {
    const start = offsets[segment]! * CHART_POINT_STRIDE
    const end = offsets[segment + 1]! * CHART_POINT_STRIDE
    if (end - start < 2 * CHART_POINT_STRIDE) continue
    if (!plot) {
      paintLineRange(context, positions, start, end, area, stroke)
      continue
    }

    let runStart: number | undefined
    for (let index = start + CHART_POINT_STRIDE; index < end; index += CHART_POINT_STRIDE) {
      const previous = index - CHART_POINT_STRIDE
      const x = positions[index]!, beforeX = positions[previous]!
      const y = positions[index + 1]!, beforeY = positions[previous + 1]!
      const padding = Math.max(2, context.lineWidth / 2)
      const left = Math.min(x, beforeX) - padding
      const top = Math.min(y, beforeY, area?.baseline ?? y) - padding
      const bottom = Math.max(y, beforeY, area?.baseline ?? y) + padding
      if (intersectsChartPlot(plot, left, top, Math.abs(x - beforeX) + 2 * padding, bottom - top)) {
        if (runStart === undefined) {
          runStart = previous
          if (dashed) {
            // Dashes begin where the line enters the plot, as they do on the clipped segments of a line at rest.
            const hidden = Math.min(1, Math.max(0, plotEntry(beforeX, x, plot.x, plot.width), plotEntry(beforeY, y, plot.y, plot.height)))
            context.lineDashOffset = -hidden * Math.hypot(x - beforeX, y - beforeY)
          }
        }
      } else if (runStart !== undefined) {
        paintLineRange(context, positions, runStart, index, area, stroke)
        runStart = undefined
      }
    }
    if (runStart !== undefined) paintLineRange(context, positions, runStart, end, area, stroke)
  }
}

function paintLineMarkers({ context, frame, style, plot }: ChartPaint, { batch, series, highlight, datumStyle }: ChartMarks<LineBatch>, seriesColor: string) {
  const { positions, retained } = batch
  const base = chartMarkStyle(style.options, 'point', series)
  const ownStyle = style.datumKinds?.has('point') ? datumStyle : undefined
  // Points that a motion still draws on their way out do not count, or a line would lose its dots while it moves.
  const sparse = positions.length / CHART_POINT_STRIDE - (retained?.size ?? 0) <= 16
  if (!sparse && base?.visible !== true && !highlight && !ownStyle) return
  if (base?.visible === false && !ownStyle) return

  // Projection positions are Float32, so compare against bounds at the same precision.
  const left = plot ? Math.fround(plot.x) : -Infinity
  const right = plot ? Math.fround(plot.x + plot.width) : Infinity
  const top = plot ? Math.fround(plot.y) : -Infinity
  const bottom = plot ? Math.fround(plot.y + plot.height) : Infinity
  // A point appears and goes with the spoke it lies on.
  const spokes = frame.radialGuides?.spokes
  const opacity = context.globalAlpha
  context.save()
  context.setLineDash([])
  for (let index = 0; index < positions.length; index += CHART_POINT_STRIDE) {
    const x = positions[index]!
    const y = positions[index + 1]!
    const mark = index / CHART_POINT_STRIDE
    const emphasis = highlight?.(mark)
    const override = ownStyle?.(mark)?.point
    const options = mergeChartMarkStyle(base, override)
    if (options?.visible === false || (!sparse && !emphasis && !override && options?.visible !== true)) continue
    const radius = chartStyleNumber(options?.radius, 3.3)
    if (!radius || x < left || x > right || y < top || y > bottom) continue
    const alpha = chartStyleNumber(options?.opacity, 1, 1) * (spokes?.[mark]?.opacity ?? 1)
    if (!alpha) continue
    const inspected = emphasis === 'inspect'
    context.globalAlpha = opacity * alpha
    context.fillStyle = style.ink(options?.fill, seriesColor)
    context.beginPath()
    const path = traceChartPoint(context, style, { x, y, radius: inspected ? radius + chartInspectedPointGrowth : radius, shape: options?.shape })
    if (path) context.fill(path)
    else context.fill()
    outlineChartMark(context, style, { stroke: options?.stroke, width: options?.strokeWidth, defaultWidth: inspected ? 2 : 1.5, path })
    emphasizeChartMark(context, style, emphasis, path)
  }
  context.restore()
}

/** Lines with the area below them and their points, and the whiskers and medians of boxes. */
export const paintLines: ChartMarkPainter<LineBatch> = (paint, marks) => {
  const { context, frame, style, plot, swept } = paint
  const { batch, layer, series, color, opacity, focused } = marks
  const { options, ink } = style
  const line = chartMarkStyle(options, 'line', series)
  context.save()
  if (swept) context.clip(swept)
  const boxStrokes = layer?.kind === 'box'
  const baseWidth = chartStyleNumber(line?.width, boxStrokes ? 2 : 2.5)
  const lineWidth = baseWidth > 0 && focused ? baseWidth + chartFocusedLineWidth : baseWidth
  if (plot) {
    // A stroke is centred on its path, so a line on the plot edge keeps its outer half.
    const overflow = lineWidth / 2
    const lineClip = new Path2D()
    lineClip.rect(plot.x - overflow, plot.y - overflow, plot.width + overflow * 2, plot.height + overflow * 2)
    context.clip(lineClip)
  }
  const dash = chartDash(line?.dash, [])
  context.lineWidth = lineWidth || 2.5
  context.lineJoin = line?.join ?? 'round'
  // Square ends keep the median inside the box outline.
  context.lineCap = line?.cap ?? (boxStrokes ? 'butt' : 'round')
  context.strokeStyle = ink(line?.stroke, color)
  context.setLineDash(dash)
  const lineOpacity = chartStyleNumber(line?.opacity, 1, 1)
  context.globalAlpha = opacity * lineOpacity
  let area: LineArea | undefined
  const areaStyle = chartMarkStyle(options, 'area', series)
  if (areaStyle && (layer === undefined ? batch.hit !== 'radial' : layer.kind === 'line')) {
    const axes = frame.layout?.axes
    const axisID = layer?.yAxis ?? getChartDataBatch(frame, batch)?.yAxisID
    const axis = axes?.find(({ axis }) => axis.id === axisID) ?? axes?.find(({ axis }) => axis.orientation === 'y')
    const bottom = plot ? plot.y + plot.height : frame.viewport.height
    area = {
      baseline: Math.max(plot?.y ?? 0, Math.min(bottom, axis?.geometryScale.normalize(0) ?? bottom)),
      fill: ink(areaStyle.fill, color),
      opacity: opacity * chartStyleNumber(areaStyle.opacity, 0.23, 1),
    }
  }
  const { kind, customPalette } = style
  const segmentColors = line?.stroke || customPalette || kind === 'radar' || kind === 'distribution' || layer?.kind === 'line' ? undefined : batch.draw?.colors
  paintLine(context, batch, plot, area, segmentColors, lineWidth > 0 && lineOpacity > 0, dash.length > 0)
  context.restore()
  if (batch.offsets.length <= 1) return
  context.save()
  context.globalAlpha = opacity
  if (swept) context.clip(swept)
  paintLineMarkers(paint, marks, ink(line?.stroke, color))
  context.restore()
}
