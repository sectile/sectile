import { getChartFrameDefinition } from '@sectile/chart/frame'
import { getChartDatumInfo } from '@sectile/chart/model'
import { CHART_RECTANGLE_STRIDE } from '@sectile/chart/projection'
import { chartDash, chartMarkStyle, chartStepInset, chartStyleNumber } from '../chart.style'
import { fillChartRectangle, forEachChartRectangle, traceChartRectangle, type ChartRectanglePainter } from './rectangles'

/** The steps of a waterfall, joined by a line from the balance of one to the start of the next. */
export const paintWaterfalls: ChartRectanglePainter = (paint, marks) => {
  const { context, frame, style } = paint
  const { batch, series } = marks
  const { rectangles } = batch
  const line = chartMarkStyle(style.options, 'line', series)
  const connectorWidth = chartStyleNumber(line?.width, 1)
  // The ends of the bars that the next connector may start from, and how much each of them does: a bar that joins
  // or leaves takes its place between two others only as far as it is there.
  const balances: { x: number; y: number; share: number }[] = []
  // Bars on their way out come last in their batch, and the connectors follow the bars from left to right.
  const order = batch.retained?.size
    ? Array.from(batch.identityIndices, (_, mark) => mark)
      .sort((first, second) => rectangles[first * CHART_RECTANGLE_STRIDE]! - rectangles[second * CHART_RECTANGLE_STRIDE]!) : undefined
  forEachChartRectangle(paint, marks, { kind: 'bar', opacity: marks.opacity * paint.fade, flat: true, order }, rectangle => {
    const { mark, place } = rectangle
    const inset = chartStepInset(place.width, rectangle.style, 'waterfall')
    const x = place.x + inset
    const width = place.width - inset * 2
    let { y, height } = place
    let color = marks.color
    const model = getChartFrameDefinition(frame, batch, mark)?.model
    if (model) {
      const info = getChartDatumInfo(model, marks.datumAt(mark)!)
      const change = info?.role === 'change'
      const falls = batch.turning?.has(mark) ? !batch.turning.get(mark)
        : change ? (info?.delta ?? 0) < 0 : (info?.balance ?? 0) < 0
      const endpoint = falls ? y + height : y
      const start = change ? (falls ? y : y + height) : endpoint
      color = style.waterfall[change ? (falls ? 1 : 0) : 2]!
      for (const balance of balances) {
        // On the way two bars can stand apart that meet in the end, and their connector appears as they do.
        const apart = Math.abs(balance.y - start)
        const meeting = frame.progress === undefined ? (apart < 1 ? 1 : 0) : Math.max(0, 1 - apart / 12)
        if (!meeting || !connectorWidth) continue
        context.save()
        context.strokeStyle = style.ink(line?.stroke, style.label)
        context.lineWidth = connectorWidth
        context.globalAlpha *= balance.share * meeting * chartStyleNumber(line?.opacity, 1, 1)
        context.lineCap = line?.cap ?? 'butt'
        context.setLineDash(chartDash(line?.dash, [3, 3]))
        context.beginPath()
        context.moveTo(balance.x, balance.y)
        context.lineTo(x, balance.y)
        context.stroke()
        context.restore()
      }
      const share = batch.markOpacity?.[mark] ?? 1
      if (share === 1) balances.length = 0
      for (const balance of balances) balance.share *= 1 - share
      balances.push({ x: x + width, y: endpoint, share })
      if (height < 2) {
        y -= 1
        height = 2
      }
    }
    if (traceChartRectangle(paint, { x, y, width, height }, chartStyleNumber(rectangle.style?.cornerRadius, 4))) {
      fillChartRectangle(paint, marks, rectangle, color)
    }
  })
}
