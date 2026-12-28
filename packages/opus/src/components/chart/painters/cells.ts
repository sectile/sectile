import { getChartFrameValueRange, type ChartFrameBatch } from '@sectile/chart/frame'
import { CHART_CELL_STRIDE } from '@sectile/chart/projection'
import { emphasizeChartMark, intersectsChartPlot, outlineChartMark, type ChartMarkPainter } from '../chart-painter'
import { chartMarkStyle, chartStyleNumber, mergeChartMarkStyle } from '../chart.style'

/** The cells of a heatmap, and the density of a scatter with many points. */
export const paintCells: ChartMarkPainter<Extract<ChartFrameBatch, { type: 'cell' }>> = ({ context, style, plot, fade }, marks) => {
  const { batch, series, highlight, datumStyle } = marks
  const { cells, reduction, markOpacity } = batch
  const { ramp, ink, options } = style
  const base = chartMarkStyle(options, 'cell', series)
  const opacity = fade * marks.opacity
  const [minimum, maximum] = getChartFrameValueRange(batch)
  for (let index = 0; index < cells.length; index += CHART_CELL_STRIDE) {
    const mark = index / CHART_CELL_STRIDE
    const cell = mergeChartMarkStyle(base, datumStyle?.(mark)?.cell)
    const strength = (markOpacity?.[mark] ?? 1) * chartStyleNumber(cell?.opacity, 1, 1)
    if (strength <= 0) continue
    context.globalAlpha = opacity * strength
    const x = cells[index]!
    const y = cells[index + 1]!
    const width = Math.max(2, cells[index + 2]!)
    const height = Math.max(2, cells[index + 3]!)
    const radius = reduction === 'density' ? Math.min(13, 2 + Math.sqrt(cells[index + 4]!) * 1.7) : 0
    const inset = chartStyleNumber(cell?.padding, Math.min(2, width / 8, height / 8), Math.min(width, height) / 2)
    const left = x + (radius ? width / 2 - radius : inset)
    const top = y + (radius ? height / 2 - radius : inset)
    const markWidth = radius ? 2 * radius : width - inset * 2
    const markHeight = radius ? 2 * radius : height - inset * 2
    if (!markWidth || !markHeight || !intersectsChartPlot(plot, left, top, markWidth, markHeight)) continue
    const fraction = Math.min(1, Math.max(0, (cells[index + 4]! - minimum) / (maximum - minimum)))
    context.fillStyle = ink(cell?.fill, ramp[Math.round(fraction * (ramp.length - 1))]!)
    context.beginPath()
    if (radius) {
      context.arc(x + width / 2, y + height / 2, radius, 0, Math.PI * 2)
    } else {
      context.roundRect(left, top, markWidth, markHeight, chartStyleNumber(cell?.cornerRadius, 3))
    }
    context.fill()
    outlineChartMark(context, style, { stroke: cell?.stroke, width: cell?.strokeWidth, defaultWidth: cell?.stroke ? 1 : 0 })
    emphasizeChartMark(context, style, highlight?.(mark))
  }
}
