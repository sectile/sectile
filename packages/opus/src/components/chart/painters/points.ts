import type { ChartFrameBatch } from '@sectile/chart/frame'
import { CHART_POINT_STRIDE } from '@sectile/chart/projection'
import { chartBatchColor, chartInspectedPointGrowth, emphasizeChartMark, intersectsChartPlot, outlineChartMark, traceChartPoint,
  type ChartMarkEmphasis, type ChartMarkPainter } from '../chart-painter'
import { chartMarkStyle, chartStyleNumber, mergeChartMarkStyle, type ChartPointStyle } from '../chart.style'

/** The points of a scatter, one path for neighbors that look the same. */
export const paintPoints: ChartMarkPainter<Extract<ChartFrameBatch, { type: 'point' }>> = ({ context, style, plot, fade }, marks) => {
  const { batch, series, color, highlight } = marks
  const base = chartMarkStyle(style.options, 'point', series)
  const datumStyle = style.datumKinds?.has('point') ? marks.datumStyle : undefined
  if (base?.visible === false && !datumStyle) return
  if (batch.clip) {
    context.beginPath()
    context.rect(batch.clip.x, batch.clip.y, batch.clip.width, batch.clip.height)
    context.clip()
  }
  const palette = base?.fill || style.customPalette ? undefined : batch.colors
  const opacity = fade * marks.opacity
  const baseColor = style.ink(base?.fill, color)
  const emphasized: { x: number; y: number; radius: number; shape: ChartPointStyle['shape']; alpha: number; fill: string; emphasis: NonNullable<ChartMarkEmphasis> }[] = []
  let bufferedFill: string | undefined
  let bufferedOpacity = 0
  function flush() {
    if (bufferedFill === undefined) return
    context.fill()
    bufferedFill = undefined
  }
  for (let index = 0; index < batch.positions.length; index += CHART_POINT_STRIDE) {
    const mark = index / CHART_POINT_STRIDE
    const options = mergeChartMarkStyle(base, datumStyle?.(mark)?.point)
    const alpha = (batch.markOpacity?.[mark] ?? 1) * chartStyleNumber(options?.opacity, 1, 1)
    if (options?.visible === false || alpha <= 0) continue
    const x = batch.positions[index]!
    const y = batch.positions[index + 1]!
    const radius = batch.radii?.[mark] ?? chartStyleNumber(options?.radius, 3.5)
    if (!radius || !intersectsChartPlot(plot, x - radius, y - radius, radius * 2, radius * 2)) continue
    const fill = options === base && !palette ? baseColor : style.ink(options?.fill, chartBatchColor(palette, mark) ?? color)
    const individual = typeof options?.shape === 'object' || !!chartStyleNumber(options?.strokeWidth, options?.stroke ? 1 : 0)
    if (individual || fill !== bufferedFill || alpha !== bufferedOpacity) {
      flush()
      context.beginPath()
      context.globalAlpha = opacity * alpha
      context.fillStyle = fill
      if (!individual) {
        bufferedFill = fill
        bufferedOpacity = alpha
      }
    }
    const path = traceChartPoint(context, style, { x, y, radius, shape: options?.shape })
    if (individual) {
      if (path) context.fill(path)
      else context.fill()
      outlineChartMark(context, style, { stroke: options?.stroke, width: options?.strokeWidth, defaultWidth: options?.stroke ? 1 : 0, path })
    }
    const emphasis = highlight?.(mark)
    if (emphasis) emphasized.push({ x, y, radius, shape: options?.shape, alpha, fill, emphasis })
  }
  flush()
  for (const { x, y, radius, shape, alpha, fill, emphasis } of emphasized) {
    context.globalAlpha = opacity * alpha
    context.beginPath()
    if (emphasis === 'inspect') {
      context.fillStyle = fill
      const path = traceChartPoint(context, style, { x, y, radius: radius + chartInspectedPointGrowth, shape })
      if (path) context.fill(path)
      else context.fill()
      outlineChartMark(context, style, { defaultWidth: 2, path })
      continue
    }
    emphasizeChartMark(context, style, emphasis, traceChartPoint(context, style, { x, y, radius, shape }))
  }
}
