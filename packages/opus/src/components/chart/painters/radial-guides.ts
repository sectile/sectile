import { fitChartText } from '../chart-axis-text'
import type { ChartGuidePainter } from '../chart-painter'

/** The rings and spokes of a radar, with their names. */
export const radialGuides: ChartGuidePainter = {
  paintGrid(context, { radialGuides: guides }, { style, grid }) {
    if (!guides || grid === 'none' || !style.gridWidth || !style.gridOpacity) return
    const { center, radius, spokes, ticks } = guides
    context.save()
    context.strokeStyle = style.grid
    context.lineWidth = style.gridWidth
    context.lineCap = style.gridCap
    context.lineJoin = style.gridJoin
    context.globalAlpha = style.gridOpacity
    const ring = (size: number) => {
      context.beginPath()
      if (spokes.length < 3) {
        context.arc(center.x, center.y, size, 0, Math.PI * 2)
      } else {
        for (const { x, y } of spokes) context.lineTo(center.x + x * size, center.y + y * size)
        context.closePath()
      }
    }
    ring(radius)
    context.fillStyle = `color-mix(in oklab, ${style.grid} 22%, transparent)`
    context.fill()
    context.stroke()
    context.setLineDash(style.gridDash)
    for (const { position, opacity = 1 } of ticks) {
      if (position > 0 && position < radius - 0.5) {
        context.globalAlpha = style.gridOpacity * opacity
        ring(position)
        context.stroke()
      }
    }
    context.setLineDash([])
    for (const { x, y, opacity = 1 } of spokes) {
      context.globalAlpha = style.gridOpacity * opacity
      context.beginPath()
      context.moveTo(center.x, center.y)
      context.lineTo(center.x + x * radius, center.y + y * radius)
      context.stroke()
    }
    context.restore()
  },
  paintAxes(context, { radialGuides: guides, viewport }, { style, formats }) {
    if (!guides) return undefined
    const { center, radius, spokes, ticks } = guides
    context.save()
    context.fillStyle = style.label
    context.textBaseline = 'middle'
    context.textAlign = 'left'
    for (const { x, y, label, opacity = 1 } of spokes) {
      if (opacity <= 0) continue
      const labelX = center.x + x * (radius + 13)
      const labelY = center.y + y * (radius + 13)
      // A name lies outside its spoke, and moves over to the other side as the spoke passes the top or the bottom.
      const before = (1 - Math.max(-1, Math.min(1, x / 0.3))) / 2
      const available = Math.min(labelX / before, (viewport.width - labelX) / (1 - before))
      const fitted = fitChartText(context, label, available - 4)
      context.globalAlpha = opacity
      if (fitted) context.fillText(fitted.text, labelX - fitted.width * before, labelY)
    }
    context.globalAlpha = 1
    // The extent changes where the ticks of both extents are half there.
    const values = ticks.flatMap(({ value, opacity = 1 }) => opacity >= 0.5 ? [value] : [])
    const minimum = values.at(0)
    const maximum = values.at(-1)
    if (minimum !== undefined && maximum !== undefined && minimum < maximum) {
      context.textBaseline = 'bottom'
      context.fillText(`${formats.number('exact').format(minimum)}–${formats.number('exact').format(maximum)}`,
        Math.max(4, center.x - radius), Math.max(style.textHeight + 4, center.y - radius))
    }
    context.restore()
    return undefined
  },
}
