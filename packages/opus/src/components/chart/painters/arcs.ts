import type { ChartFrameBatch } from '@sectile/chart/frame'
import { CHART_ARC_STRIDE } from '@sectile/chart/projection'
import { chartOwnColors } from '../chart-mark-details'
import { chartBatchColor, emphasizeChartMark, outlineChartMark, type ChartMarkPainter } from '../chart-painter'
import { chartMarkStyle, chartStyleNumber, mergeChartMarkStyle } from '../chart.style'

/** The slices of a pie, a donut or a sunburst. */
export const paintArcs: ChartMarkPainter<Extract<ChartFrameBatch, { type: 'arc' }>> = (paint, marks) => {
  const { context, style, progress } = paint
  const { batch, layer, series, opacity, highlight, datumStyle } = marks
  const { customPalette, ink, kind, options } = style
  const colors = customPalette || kind === 'hierarchy' || layer?.kind === 'pie' || layer?.kind === 'donut' ? undefined : batch.colors
  const ownColor = chartOwnColors(paint, marks)
  const base = chartMarkStyle(options, 'slice', series)
  const { arcs } = batch
  const sweep = progress === 1 ? Infinity : arcs[4]! + (arcs[arcs.length - 1]! - arcs[4]!) * paint.sweep
  for (let index = 0; index < arcs.length; index += CHART_ARC_STRIDE) {
    const x = arcs[index]!, y = arcs[index + 1]!
    const inner = arcs[index + 2]!, outer = arcs[index + 3]!
    const start = arcs[index + 4]!, endAngle = arcs[index + 5]!
    const end = Math.min(endAngle, sweep)
    if (outer <= 0 || end <= start) continue
    const fullCircle = end - start >= 2 * Math.PI - 1e-6
    const mark = index / CHART_ARC_STRIDE
    const slice = mergeChartMarkStyle(base, datumStyle?.(mark)?.slice)
    const strength = (batch.markOpacity?.[mark] ?? 1) * chartStyleNumber(slice?.opacity, 1, 1)
    if (strength <= 0) continue
    context.globalAlpha = opacity * strength
    context.fillStyle = ink(slice?.fill, chartBatchColor(colors, mark) ?? ownColor(mark))
    context.beginPath()
    context.arc(x, y, outer, start, end)
    if (inner > 0) {
      if (fullCircle) context.moveTo(x + inner * Math.cos(end), y + inner * Math.sin(end))
      context.arc(x, y, inner, end, start, true)
    } else if (!fullCircle) {
      context.lineTo(x, y)
    }
    context.closePath()
    context.fill()
    outlineChartMark(context, style, { stroke: slice?.stroke, width: slice?.strokeWidth, defaultWidth: 2 })
    emphasizeChartMark(context, style, highlight?.(mark))
  }
}
