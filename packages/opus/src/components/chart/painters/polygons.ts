import type { ChartFrameBatch } from '@sectile/chart/frame'
import { CHART_POINT_STRIDE } from '@sectile/chart/projection'
import { chartOwnColors } from '../chart-mark-details'
import { chartBatchColor, type ChartMarkPainter } from '../chart-painter'
import { chartMarkStyle, chartStyleNumber } from '../chart.style'

/** The areas of a band or a radar, and the links of a flow. */
export const paintPolygons: ChartMarkPainter<Extract<ChartFrameBatch, { type: 'polygon' }>> = (paint, marks) => {
  const { context, style, fade } = paint
  const { batch, series, color, highlight, datumStyle } = marks
  const { kind, customPalette, ink, colors, options } = style
  const { positions, triangles } = batch
  const flow = kind === 'sankey'
  const progress = fade * marks.opacity
  const base = chartMarkStyle(options, flow ? 'link' : 'area', series)
  function appendTriangle(index: number, path: Path2D | CanvasRenderingContext2D = context) {
    const at = index * 3
    const first = triangles[at]! * CHART_POINT_STRIDE
    const second = triangles[at + 1]! * CHART_POINT_STRIDE
    const third = triangles[at + 2]! * CHART_POINT_STRIDE
    path.moveTo(positions[first]!, positions[first + 1]!)
    path.lineTo(positions[second]!, positions[second + 1]!)
    path.lineTo(positions[third]!, positions[third + 1]!)
    path.closePath()
  }
  const count = triangles.length / 3
  const baseColor = ink(base?.fill, (customPalette || kind === 'radar' || kind === 'band' ? undefined : chartBatchColor(batch.colors, 0)) ?? color)
  const baseOpacity = chartStyleNumber(base?.opacity, flow ? 0.62 : kind === 'radar' ? 0.14 : batch.opacity ?? 1, 1)
  if (flow || batch.markOpacity) {
    const paths = new Map<string, { color: string; opacity: number; path: Path2D }>()
    const ownColor = chartOwnColors(paint, marks)
    for (let index = 0; index < count; index++) {
      const datum = flow ? datumStyle?.(index)?.link : undefined
      const fill = flow ? ink(datum?.fill ?? base?.fill, ownColor(index)) : baseColor
      const opacity = (batch.markOpacity?.[index] ?? 1) * chartStyleNumber(datum?.opacity, baseOpacity, 1)
      if (opacity <= 0) continue
      const key = `${opacity}:${fill}`
      let group = paths.get(key)
      if (!group) paths.set(key, group = { color: fill, opacity, path: new Path2D() })
      appendTriangle(index, group.path)
    }
    paths.forEach(({ path, color, opacity }) => {
      context.globalAlpha = progress * opacity
      context.fillStyle = color
      context.fill(path)
    })
  } else {
    context.globalAlpha = baseOpacity * progress
    context.fillStyle = baseColor
    context.beginPath()
    for (let index = 0; index < count; index++) appendTriangle(index)
    context.fill()
  }
  if (highlight) {
    context.beginPath()
    for (let index = 0; index < count; index++) {
      const emphasis = highlight(index)
      if (emphasis && emphasis !== 'inspect' && (batch.markOpacity?.[index] ?? 1) > 0) appendTriangle(index)
    }
    context.globalAlpha = progress * 0.25
    context.fillStyle = colors.focus
    context.fill()
  }
}
