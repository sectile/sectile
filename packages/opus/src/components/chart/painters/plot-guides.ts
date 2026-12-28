import type { ChartFramePlotLayout } from '@sectile/chart/frame'
import { chartMomentExtent, chartTickPrecision } from '@sectile/chart/layout'
import { chartAxisTitle, fitChartText } from '../chart-axis-text'
import type { ChartFormats } from '../chart-format'
import type { ChartID } from '../chart-data'
import type { ChartGuidePainter, ChartTextContext } from '../chart-painter'

/** Writes ticks as finely as the distance between them asks for, in the app's temporal locale and zone. */
function tickLabels({ axis, descriptor, ticks, precision = chartTickPrecision({ axis, descriptor }, ticks) }: ChartFramePlotLayout['axes'][number], formats: ChartFormats) {
  if (precision?.kind === 'temporal') {
    const { minimum, maximum } = chartMomentExtent({ axis, descriptor }) ?? descriptor.geometryDomain
    const year = formats.date('year')
    const moment = formats.moment({ ...precision, year: precision.date && year.format(minimum) !== year.format(maximum) })
    return { full: (value: number) => moment.format(value) }
  }
  if (!precision) return { full: (value: number) => formats.number('rounded').format(value) }
  const { step, fractionDigits } = precision
  const decimals = formats.decimals(fractionDigits)
  return {
    full: (value: number) => decimals.format(value),
    short: (value: number) => {
      const digits = value === 0 ? 1 : Math.floor(Math.log10(Math.abs(value))) - Math.floor(Math.log10(step)) + 2
      return formats.compact(Math.max(1, Math.min(digits, 21))).format(value)
    },
  }
}

/** How far a number may be squeezed to fit beside its axis before it is left out. */
const minimumTickScale = 0.6

function wrapAxisText(context: ChartTextContext, text: string, limit: number) {
  if (context.measureText(text).width <= limit) return [text]
  const lines: string[] = []
  let line = ''
  for (const word of text.trim().split(/\s+/u)) {
    const joined = line ? `${line} ${word}` : word
    if (context.measureText(joined).width <= limit) {
      line = joined
      continue
    }
    if (line) lines.push(line)
    line = word
    if (context.measureText(word).width <= limit) continue
    line = ''
    for (const character of word) {
      if (line && context.measureText(line + character).width > limit) {
        lines.push(line)
        line = ''
      }
      line += character
    }
  }
  if (line) lines.push(line)
  return lines
}

/** The grid and the axes of a plot. */
export const plotGuides: ChartGuidePainter = {
  paintGrid(context, { layout }, { style, opacity: visibility }) {
    if (!layout || !style.gridWidth || !style.gridOpacity) return
    const { plot } = layout
    context.save()
    context.strokeStyle = style.grid
    context.lineWidth = style.gridWidth
    context.lineCap = style.gridCap
    context.lineJoin = style.gridJoin
    for (const { axis, ticks } of layout.axes) {
      const opacityScale = visibility[axis.orientation] * (axis.scale === 'categorical' ? visibility.categorical : 1)
      if (!opacityScale) continue
      for (const { position, opacity = 1 } of ticks) {
        const start = axis.orientation === 'y' ? plot.y : plot.x
        const end = start + (axis.orientation === 'y' ? plot.height : plot.width)
        if (opacity <= 0 || position < start - 0.5 || position > end + 0.5) continue
        context.globalAlpha = opacity * opacityScale * style.gridOpacity
        const baseline = position >= end - 0.5 || position <= start + 0.5
        context.setLineDash(baseline ? [] : style.gridDash)
        context.beginPath()
        if (axis.orientation === 'y') {
          context.moveTo(plot.x, position)
          context.lineTo(plot.x + plot.width, position)
        } else {
          context.moveTo(position, plot.y)
          context.lineTo(position, plot.y + plot.height)
        }
        context.stroke()
      }
    }
    context.restore()
  },
  paintAxes(context, { layout }, { style, formats, formatTick, titled, written }) {
    if (!layout) return
    const texts = new Map<ChartID, ReadonlyMap<string | number, { label: string; squeezable: boolean }>>()
    const { plot, viewport } = layout
    const plotEndY = plot.y + plot.height
    context.save()
    context.fillStyle = style.label
    const lineHeight = Math.ceil(style.textHeight * 1.15)
    const edge = 4
    const tickGap = 8
    for (const axisLayout of layout.axes) {
      const { axis, ticks } = axisLayout
      const horizontal = axis.orientation === 'x'
      const right = !horizontal && axis.side === 'right'
      const axisX = right ? plot.x + plot.width : plot.x
      const tickDirection = right ? 1 : -1
      const categorical = axis.scale === 'categorical' && axis.categories === undefined
      const labelWidth = horizontal ? Math.min(120, viewport.width - 2 * edge)
        : (right ? viewport.width - axisX : axisX) - tickGap - edge
      const order = [...ticks].sort((first, second) => (second.opacity ?? 1) - (first.opacity ?? 1) || first.position - second.position)
      const labels = tickLabels(axisLayout, formats)
      const plotStart = horizontal ? plot.x : plot.y
      const plotEnd = plotStart + (horizontal ? plot.width : plot.height)
      const occupied: { start: number; end: number }[] = []
      const before = written?.get(axis.id)
      const own = new Map<string | number, { label: string; squeezable: boolean }>()
      texts.set(axis.id, own)
      const write = (value: string | number) => {
        const customLabel = formatTick?.(value, axis)
        let label = customLabel ?? (typeof value === 'number' && !categorical ? labels.full(value) : String(value))
        let squeezable = false
        if (label && customLabel === undefined && typeof value === 'number' && !categorical && labels.short
          && context.measureText(label).width > labelWidth) {
          const short = labels.short(value)
          if (context.measureText(short).width < context.measureText(label).width) label = short
          squeezable = context.measureText(label).width * minimumTickScale <= labelWidth
        }
        return { label, squeezable }
      }

      for (const { value, position, opacity = 1, leaving } of order) {
        if (opacity < 0.12 || position < plotStart - 0.5 || position > plotEnd + 0.5) continue
        const text = (leaving ? before?.get(value) : undefined) ?? write(value)
        own.set(value, text)
        const { label, squeezable } = text
        if (!label) continue
        const lines = categorical ? wrapAxisText(context, label, labelWidth) : [label]
        if (!lines.length) continue
        const natural = Math.max(...lines.map(line => context.measureText(line).width))
        const width = squeezable ? Math.min(natural, labelWidth) : natural
        const height = lines.length * lineHeight
        const top = horizontal ? plotEndY + tickGap : position - height / 2
        const left = Math.max(edge, Math.min(position - width / 2, viewport.width - width - edge))
        if (width > labelWidth || top < edge || top + height > viewport.height - edge) continue
        const start = horizontal ? left : top
        const end = start + (horizontal ? width : height)
        if (occupied.some(interval => start < interval.end + tickGap && end > interval.start - tickGap)) continue
        occupied.push({ start, end })
        context.globalAlpha = opacity
        context.strokeStyle = style.label
        context.lineWidth = 1
        context.beginPath()
        if (horizontal) {
          context.moveTo(position, plotEndY)
          context.lineTo(position, plotEndY + 3)
        } else {
          context.moveTo(axisX, position)
          context.lineTo(axisX + tickDirection * 3, position)
        }
        context.stroke()
        context.textAlign = horizontal ? 'center' : right ? 'left' : 'right'
        context.textBaseline = 'top'
        lines.forEach((line, index) => {
          context.fillText(line, horizontal ? left + width / 2 : axisX + tickDirection * tickGap, top + index * lineHeight, labelWidth)
        })
      }

      if (titled) continue
      const label = chartAxisTitle(axis.label, axis.unit)
      if (!label) continue
      const fitted = fitChartText(context, label, plot.width)
      if (!fitted) continue
      context.globalAlpha = 1
      context.textAlign = horizontal ? 'center' : right ? 'right' : 'left'
      context.textBaseline = 'middle'
      context.fillText(fitted.text, horizontal ? plot.x + plot.width / 2 : axisX, horizontal ? plotEndY + 32 : plot.y / 2)
    }
    context.restore()
    return texts
  },
}
