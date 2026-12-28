import { chartMomentExtent, chartTickPrecision, type ChartAxisLayout, type ChartPlotRect } from '@sectile/chart/layout'
import type { ChartCommand, ChartState } from '@sectile/chart/interaction'
import { getChartDatumInfo } from '@sectile/chart/model'
import {
  chartEaseInOut,
  chartEaseOut,
  createChartMotionPlanner,
  getChartFrameDatumID,
  getChartFrameDefinition,
  getChartFrameLayerID,
  getChartFrameValueRange,
  type ChartFrame,
  type ChartFrameBatch,
  type ChartFramePlotLayout,
  type ChartFrameRadialGuideLayout,
  type ChartMotion,
} from '@sectile/chart/motion'
import {
  CHART_ARC_STRIDE,
  CHART_CELL_STRIDE,
  CHART_POINT_STRIDE,
  CHART_RECTANGLE_STRIDE,
  getChartDataBatch,
  type ChartProjection,
  type ChartProjectionBatch,
} from '@sectile/chart/projection'
import type { ChartRootProps, ChartRootSlotProps } from '@sectile/vue/chart'
import { isMotionEnabled, readCssDuration } from '../../styles/css-duration'
import { observeElementIntersection } from '../../utils/element-intersection'
import { observeReducedMotion, prefersReducedMotion } from '../../utils/reduced-motion'
import {
  chartBarSpan,
  chartBodySpan,
  chartDash,
  chartMarkStyle,
  chartSeriesColor,
  chartSeriesCount,
  chartStepInset,
  chartStyleNumber,
  mergeChartMarkStyle,
  type ChartMarkStyles,
  type ChartPointStyle,
  type ChartStylePresentation,
  type ChartStyles,
} from './chart.style'
import { chartMarkDetails } from './chart-mark-details'
import type { ChartMarkNames } from './chart-mark-names'
import type { ChartID } from './chart-data'
import { createChartFormats, type ChartFormats, type ChartFormatting } from './chart-format'
import { defaultTemporalFormatting } from '../temporal/temporal-display'
import { chartEmphasisBandPadding, chartFocusedLineWidth, chartGroupRecededOpacity, createChartSeriesRecede,
  type ChartEmphasisBand, type ChartEmphasisGroup, type ChartEmphasisSource } from './chart-emphasis'
import { followChartTooltip } from './chart-tooltip'
import { barBaseline, chartRevealProgress } from './chart.motion'

type ChartDOM = NonNullable<ChartRootProps['dom']>
type Renderer = Exclude<NonNullable<ChartDOM['renderer']>, string>
export const chartOverlayDefaults = { axes: 'renderer', grid: 'renderer', legend: 'renderer' } as const
type ViewPhase = Extract<ChartCommand, { type: 'view-phase' }>['phase']
export type ChartTickFormatter = (value: string | number, axis: ChartAxisLayout['axis']) => string | undefined
export type ChartGrid = 'auto' | 'x' | 'y' | 'both' | 'none'
type GridOpacity = Readonly<{ x: number; y: number; categorical: number }>
type PaintLayer = NonNullable<ChartFrame['definition']>['layers'][number]

const joinBarStart = 1
const joinBarEnd = 2

function barValueZero(frame: ChartFrame, batch: ChartFrameBatch, layer: PaintLayer | undefined, horizontal: boolean) {
  const data = getChartDataBatch(frame, batch)
  const axisID = horizontal ? data?.xAxisID ?? layer?.xAxis : data?.yAxisID ?? layer?.yAxis
  const axes = frame.layout?.axes
  const valueAxis = axes?.find(({ axis }) => axis.id === axisID)
    ?? axes?.find(({ axis }) => axis.orientation === (horizontal ? 'x' : 'y'))
  return valueAxis?.geometryScale.normalize(0)
}

function intersectsChartPlot(plot: ChartPlotRect | undefined, x: number, y: number, width: number, height: number) {
  return !plot || (x + width > plot.x && x < plot.x + plot.width && y + height > plot.y && y < plot.y + plot.height)
}

function revealBarStart(start: number, size: number, zero: number | null | undefined, horizontal: boolean, progress: number) {
  return start + (barBaseline(start, size, zero, horizontal) - start) * (1 - progress)
}

// Where a bar's category sits along its axis, so bars rise in reading order.
function barRevealOffset(plot: ChartPlotRect, x: number, y: number, width: number, height: number, horizontal: boolean) {
  return horizontal ? (y + height / 2 - plot.y) / plot.height : (x + width / 2 - plot.x) / plot.width
}

function stackedBarJoins(frame: ChartFrame, plot: ChartPlotRect, progress: number, styles?: ChartStyles) {
  type Segment = { start: number; end: number; joins: Uint8Array; mark: number }
  let stacks: Map<string, Map<string, Segment[]>> | undefined
  let joinsByBatch: Map<ChartFrameBatch, Uint8Array> | undefined

  for (const batch of frame.batches) {
    if (batch.type !== 'rectangle' || (batch.batchOpacity ?? 1) <= 0) continue
    const layer = getChartFrameDefinition(frame, batch)?.layers[batch.layerIndex]
    if (layer?.kind !== 'bar' || typeof layer.barPlacement !== 'object') continue

    const horizontal = batch.hit === 'category-y'
    const stackKey = JSON.stringify([layer.xAxis, layer.yAxis, horizontal, layer.barPlacement.stack])
    stacks ??= new Map()
    let bands = stacks.get(stackKey)
    if (!bands) stacks.set(stackKey, bands = new Map())
    const joins = new Uint8Array(batch.rectangles.length / CHART_RECTANGLE_STRIDE)
    ;(joinsByBatch ??= new Map()).set(batch, joins)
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

  for (const bands of stacks?.values() ?? []) {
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

function joinedBarRadii(radius: number, joins: number, horizontal: boolean) {
  const start = joins & joinBarStart ? 0 : radius
  const end = joins & joinBarEnd ? 0 : radius
  return horizontal ? [start, end, end, start] : [start, start, end, end]
}

export function chartAxisTitle(label?: string, unit?: string) {
  return label && unit ? `${label} (${unit})` : label || unit || ''
}

/** `inspect` marks a member of the group a shared tooltip describes. */
type MarkEmphasis = 'hover' | 'active' | 'selected' | 'inspect' | undefined
type MarkHighlighter = (index: number) => MarkEmphasis
type PaintMarkStyles = (index: number) => ChartMarkStyles | undefined
interface MarkColors {
  surface: string
  focus: string
}

function readChartPaintStyle(canvas: HTMLCanvasElement, projection: ChartFrame, configuration?: ChartStylePresentation) {
  const css = getComputedStyle(canvas)
  const read = (name: string) => css.getPropertyValue(name).trim()
  const heatmap = projection.batches.some(batch => batch.type === 'cell')
  const low = heatmap ? read('--opus-chart-heatmap-low') : ''
  const middle = heatmap ? read('--opus-chart-heatmap-mid') : ''
  const high = heatmap ? read('--opus-chart-heatmap-high') : ''
  const palette = Array.from({ length: configuration?.count ?? chartSeriesCount }, (_, index) => read(chartSeriesColor(index, configuration?.count)))
  const inks = new Map(Array.from(configuration?.colorVariables ?? [], ([value, name]) => [value, read(name)] as const))
  const ink = (value: string | undefined, fallback: string) => (value && inks.get(value)) || fallback
  const options = configuration?.options
  const textHeight = chartStyleNumber(options?.axis?.fontSize, Number.parseFloat(css.fontSize))
  const motion = readCssDuration(css, '--opus-motion-standard') !== 0
  return {
    kind: canvas.closest('[data-scope="chart"][data-part="root"]')?.getAttribute('data-opus-chart-kind'),
    palette,
    options,
    ink,
    datumKinds: configuration?.datumKinds,
    pointPaths: new Map<string, Path2D>(),
    customPalette: configuration?.customPalette,
    grid: ink(options?.grid?.stroke, read('--opus-chart-grid')),
    gridWidth: chartStyleNumber(options?.grid?.width, 1),
    gridDash: chartDash(options?.grid?.dash, [3, 4]),
    gridOpacity: chartStyleNumber(options?.grid?.opacity, 1, 1),
    gridCap: options?.grid?.cap ?? 'butt',
    gridJoin: options?.grid?.join ?? 'miter',
    label: read('--opus-chart-label'),
    font: `${css.fontWeight} ${textHeight}px ${css.fontFamily}`,
    direction: css.direction === 'rtl' ? 'rtl' as const : 'ltr' as const,
    textHeight,
    colors: { surface: read('--opus-color-surface'), focus: read('--opus-color-focus') },
    nameColor: read('--opus-color-text'),
    nameChip: `color-mix(in oklab, ${read('--opus-color-surface')} 90%, transparent)`,
    band: read('--opus-chart-inspect-band'),
    bandEdge: read('--opus-chart-inspect-band-edge'),
    waterfall: [read('--opus-chart-rise'), read('--opus-chart-fall'), read('--opus-chart-total')],
    ramp: heatmap ? Array.from({ length: 17 }, (_, index) => index <= 8
      ? `color-mix(in oklab, ${middle} ${index * 12.5}%, ${low})`
      : `color-mix(in oklab, ${high} ${(index - 8) * 12.5}%, ${middle})`) : [],
    histogram: read('--opus-chart-adjoining-bars') === '1',
    rise: read('--opus-chart-rise'),
    fall: read('--opus-chart-fall'),
    // `--opus-motion-standard` at 0s turns every chart animation off, as it does for the rest of Opus.
    motion,
    duration: {
      '--opus-chart-enter-duration': motion ? readCssDuration(css, '--opus-chart-enter-duration') : 0,
      '--opus-chart-update-duration': motion ? readCssDuration(css, '--opus-chart-update-duration') : 0,
      '--opus-chart-leave-duration': motion ? readCssDuration(css, '--opus-chart-leave-duration') : 0,
      '--opus-chart-category-duration': motion ? readCssDuration(css, '--opus-chart-category-duration') : 0,
    },
  }
}

export type ChartPaintStyle = ReturnType<typeof readChartPaintStyle>
export type AxisContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

function outlineMark(context: CanvasRenderingContext2D, appearance: ChartPaintStyle, stroke: string | undefined,
  width: number | undefined, defaultWidth: number, color = appearance.colors.surface, path?: Path2D) {
  const lineWidth = chartStyleNumber(width, defaultWidth)
  if (!lineWidth) return
  context.lineWidth = lineWidth
  context.strokeStyle = appearance.ink(stroke, color)
  if (path) context.stroke(path)
  else context.stroke()
}

function pointPath(path: CanvasRenderingContext2D, x: number, y: number, radius: number, shape: ChartPointStyle['shape'], appearance: ChartPaintStyle) {
  if (shape && typeof shape === 'object') {
    let original = appearance.pointPaths.get(shape.path)
    if (!original) appearance.pointPaths.set(shape.path, original = new Path2D(shape.path))
    const transformed = new Path2D()
    transformed.addPath(original, { a: radius, d: radius, e: x, f: y })
    return transformed
  } else if (shape === 'square') {
    path.rect(x - radius, y - radius, radius * 2, radius * 2)
  } else if (shape === 'diamond') {
    path.moveTo(x, y - radius)
    path.lineTo(x + radius, y)
    path.lineTo(x, y + radius)
    path.lineTo(x - radius, y)
    path.closePath()
  } else if (shape === 'triangle') {
    path.moveTo(x, y - radius)
    path.lineTo(x + radius, y + radius)
    path.lineTo(x - radius, y + radius)
    path.closePath()
  } else {
    path.moveTo(x + radius, y)
    path.arc(x, y, radius, 0, Math.PI * 2)
  }
  return undefined
}

/** Extra radius of a point in the inspected group, in CSS pixels. */
const inspectedPointGrowth = 1.5

function emphasizeMark(context: CanvasRenderingContext2D, emphasis: MarkEmphasis, colors: MarkColors, path?: Path2D) {
  // Inspected points grow where they are painted; other inspected marks keep their look.
  if (!emphasis || emphasis === 'inspect') return
  const opacity = context.globalAlpha
  context.save()
  if (path) context.clip(path)
  else context.clip()
  if (emphasis === 'hover') {
    context.fillStyle = colors.surface
    context.globalAlpha = opacity * 0.22
    if (path) context.fill(path)
    else context.fill()
    context.globalAlpha = opacity * 0.65
    context.strokeStyle = colors.focus
    context.lineWidth = 1.5
    if (path) context.stroke(path)
    else context.stroke()
  } else {
    context.strokeStyle = colors.surface
    context.lineWidth = emphasis === 'active' ? 3 : 4.5
    if (path) context.stroke(path)
    else context.stroke()
    context.strokeStyle = colors.focus
    context.lineWidth = emphasis === 'active' ? 1.25 : 2
    if (path) context.stroke(path)
    else context.stroke()
  }
  context.restore()
}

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

export function fitAxisText(context: AxisContext, text: string, limit: number) {
  const width = context.measureText(text).width
  if (width <= limit) return { text, width }
  const ellipsis = '…'
  if (context.measureText(ellipsis).width > limit) return
  const characters = Array.from(text)
  let start = 0
  let end = characters.length
  while (start < end) {
    const middle = Math.ceil((start + end) / 2)
    if (context.measureText(characters.slice(0, middle).join('') + ellipsis).width <= limit) start = middle
    else end = middle - 1
  }
  const fitted = characters.slice(0, start).join('') + ellipsis
  return { text: fitted, width: context.measureText(fitted).width }
}

function wrapAxisText(context: AxisContext, text: string, limit: number) {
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

function gridOpacity(layout: ChartFramePlotLayout | undefined, grid: ChartGrid): GridOpacity {
  if (grid === 'auto') {
    const hasY = layout?.axes.some(({ axis }) => axis.orientation === 'y' && axis.scale !== 'categorical')
    return { x: hasY ? 0 : 1, y: hasY ? 1 : 0, categorical: 0 }
  }
  return { x: grid === 'both' || grid === 'x' ? 1 : 0, y: grid === 'both' || grid === 'y' ? 1 : 0, categorical: 1 }
}

/** Milliseconds the highlight band takes to fade fully in or out. */
const chartBandFadeTime = 140

/** A soft rounded highlight around the marks a tooltip describes, painted beneath them and inside the plot. */
function paintEmphasisBand(context: CanvasRenderingContext2D, clip: Path2D, band: ChartEmphasisBand, opacity: number,
  style: ChartPaintStyle) {
  const padding = chartEmphasisBandPadding
  context.save()
  context.clip(clip)
  context.globalAlpha = opacity
  context.fillStyle = style.band
  context.strokeStyle = style.bandEdge
  context.lineWidth = 1
  context.setLineDash([])
  context.beginPath()
  context.roundRect(band.x - padding + 0.5, band.y - padding + 0.5, band.width + padding * 2 - 1, band.height + padding * 2 - 1, padding)
  context.fill()
  context.stroke()
  context.restore()
}

/** A hairline across the plot through the group a shared tooltip describes, painted beneath the marks. */
function paintGroupGuide(context: CanvasRenderingContext2D, plot: ChartPlotRect, group: ChartEmphasisGroup, style: ChartPaintStyle) {
  const { position, horizontal } = group
  if (horizontal ? position < plot.y || position > plot.y + plot.height : position < plot.x || position > plot.x + plot.width) return
  context.save()
  context.strokeStyle = style.label
  context.globalAlpha = 0.45
  context.lineWidth = 1
  context.setLineDash([])
  context.beginPath()
  if (horizontal) {
    context.moveTo(plot.x, position)
    context.lineTo(plot.x + plot.width, position)
  } else {
    context.moveTo(position, plot.y)
    context.lineTo(position, plot.y + plot.height)
  }
  context.stroke()
  context.restore()
}

function paintGrid(
  context: CanvasRenderingContext2D,
  layout: ChartFramePlotLayout,
  style: ChartPaintStyle,
  visibility: GridOpacity,
) {
  const { plot } = layout
  if (!style.gridWidth || !style.gridOpacity) return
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
}

/** What the ticks of each axis say. */
type ChartTickTexts = ReadonlyMap<ChartID, ReadonlyMap<string | number, { readonly label: string; readonly squeezable: boolean }>>

/** Paints the axes and returns their texts for the next frame, where a tick that leaves keeps the one it has. */
function paintAxes(
  context: AxisContext,
  layout: ChartFramePlotLayout,
  style: ChartPaintStyle,
  hasExternalTitles: boolean,
  formats: ChartFormats,
  formatTick: ChartTickFormatter | undefined,
  written: ChartTickTexts | undefined,
): ChartTickTexts {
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

    if (hasExternalTitles) continue
    const label = chartAxisTitle(axis.label, axis.unit)
    if (!label) continue
    const fitted = fitAxisText(context, label, plot.width)
    if (!fitted) continue
    context.globalAlpha = 1
    context.textAlign = horizontal ? 'center' : right ? 'right' : 'left'
    context.textBaseline = 'middle'
    context.fillText(fitted.text, horizontal ? plot.x + plot.width / 2 : axisX, horizontal ? plotEndY + 32 : plot.y / 2)
  }
  context.restore()
  return texts
}

function paintRadialGrid(context: CanvasRenderingContext2D, guides: ChartFrameRadialGuideLayout, style: ChartPaintStyle) {
  if (!style.gridWidth || !style.gridOpacity) return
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
}

function paintRadialAxes(context: AxisContext, guides: ChartFrameRadialGuideLayout, style: ChartPaintStyle, width: number, formats: ChartFormats) {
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
    const available = Math.min(labelX / before, (width - labelX) / (1 - before))
    const fitted = fitAxisText(context, label, available - 4)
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
}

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
  batch: Extract<ChartFrameBatch, { type: 'polyline' }>,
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
        const color = chartMarkColor(segmentColors, index / 4) ?? base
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

function chartMarkColor(colors: Uint8Array | undefined, index: number) {
  const at = index * 4
  if (colors && at + 3 < colors.length) return `rgba(${colors[at]}, ${colors[at + 1]}, ${colors[at + 2]}, ${colors[at + 3]! / 255})`
  return undefined
}

function paintPolygon(
  context: CanvasRenderingContext2D,
  batch: Extract<ChartFrameBatch, { type: 'polygon' }>,
  color: string,
  appearance: ChartPaintStyle,
  progress: number,
  base: ChartMarkStyles['area'],
  datumStyle?: PaintMarkStyles,
  highlight?: MarkHighlighter,
  colorOf?: (mark: number) => string,
) {
  const { kind, customPalette, ink, colors } = appearance
  const { positions, triangles } = batch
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
  const baseColor = ink(base?.fill, (customPalette || kind === 'radar' || kind === 'band' ? undefined : chartMarkColor(batch.colors, 0)) ?? color)
  const baseOpacity = chartStyleNumber(base?.opacity, kind === 'sankey' ? 0.62 : kind === 'radar' ? 0.14 : batch.opacity ?? 1, 1)
  if (kind === 'sankey' || batch.markOpacity) {
    const paths = new Map<string, { color: string; opacity: number; path: Path2D }>()
    for (let index = 0; index < count; index++) {
      const datum = kind === 'sankey' ? datumStyle?.(index)?.link : undefined
      const fill = kind === 'sankey' ? ink(datum?.fill ?? base?.fill, colorOf?.(index) ?? color) : baseColor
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

function paintLineMarkers(
  context: CanvasRenderingContext2D,
  { positions, retained }: Extract<ChartFrameBatch, { type: 'polyline' }>,
  appearance: ChartPaintStyle,
  base: ChartPointStyle | undefined,
  seriesColor: string,
  highlight: MarkHighlighter | undefined,
  plot?: ChartPlotRect,
  datumStyle?: PaintMarkStyles,
  opacityOf?: (mark: number) => number,
) {
  // Points that a motion still draws on their way out do not count, or a line would lose its dots while it moves.
  const sparse = positions.length / CHART_POINT_STRIDE - (retained?.size ?? 0) <= 16
  if (!sparse && base?.visible !== true && !highlight && !datumStyle) return
  if (base?.visible === false && !datumStyle) return

  // Projection positions are Float32, so compare against bounds at the same precision.
  const left = plot ? Math.fround(plot.x) : -Infinity
  const right = plot ? Math.fround(plot.x + plot.width) : Infinity
  const top = plot ? Math.fround(plot.y) : -Infinity
  const bottom = plot ? Math.fround(plot.y + plot.height) : Infinity
  const opacity = context.globalAlpha
  context.save()
  context.setLineDash([])
  for (let index = 0; index < positions.length; index += CHART_POINT_STRIDE) {
    const x = positions[index]!
    const y = positions[index + 1]!
    const mark = index / CHART_POINT_STRIDE
    const emphasis = highlight?.(mark)
    const override = datumStyle?.(mark)?.point
    const options = mergeChartMarkStyle(base, override)
    if (options?.visible === false || (!sparse && !emphasis && !override && options?.visible !== true)) continue
    const radius = chartStyleNumber(options?.radius, 3.3)
    if (!radius || x < left || x > right || y < top || y > bottom) continue
    const alpha = chartStyleNumber(options?.opacity, 1, 1) * (opacityOf?.(mark) ?? 1)
    if (!alpha) continue
    const inspected = emphasis === 'inspect'
    context.globalAlpha = opacity * alpha
    context.fillStyle = appearance.ink(options?.fill, seriesColor)
    context.beginPath()
    const path = pointPath(context, x, y, inspected ? radius + inspectedPointGrowth : radius, options?.shape, appearance)
    if (path) context.fill(path)
    else context.fill()
    outlineMark(context, appearance, options?.stroke, options?.strokeWidth, inspected ? 2 : 1.5, undefined, path)
    emphasizeMark(context, emphasis, appearance.colors, path)
  }
  context.restore()
}

function paintPoints(
  context: CanvasRenderingContext2D,
  batch: Extract<ChartFrameBatch, { type: 'point' }>,
  appearance: ChartPaintStyle,
  base: ChartPointStyle | undefined,
  color: string,
  plot: ChartPlotRect | undefined,
  highlight?: MarkHighlighter,
  datumStyle?: PaintMarkStyles,
) {
  if (base?.visible === false && !datumStyle) return
  if (batch.clip) {
    context.beginPath()
    context.rect(batch.clip.x, batch.clip.y, batch.clip.width, batch.clip.height)
    context.clip()
  }
  const palette = base?.fill || appearance.customPalette ? undefined : batch.colors
  const opacity = context.globalAlpha
  const baseColor = appearance.ink(base?.fill, color)
  const emphasized: { x: number; y: number; radius: number; shape: ChartPointStyle['shape']; alpha: number; fill: string; emphasis: NonNullable<MarkEmphasis> }[] = []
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
    const fill = options === base && !palette ? baseColor : appearance.ink(options?.fill, chartMarkColor(palette, mark) ?? color)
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
    const path = pointPath(context, x, y, radius, options?.shape, appearance)
    if (individual) {
      if (path) context.fill(path)
      else context.fill()
      outlineMark(context, appearance, options?.stroke, options?.strokeWidth, options?.stroke ? 1 : 0, undefined, path)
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
      const path = pointPath(context, x, y, radius + inspectedPointGrowth, shape, appearance)
      if (path) context.fill(path)
      else context.fill()
      outlineMark(context, appearance, undefined, undefined, 2, undefined, path)
      continue
    }
    const path = pointPath(context, x, y, radius, shape, appearance)
    emphasizeMark(context, emphasis, appearance.colors, path)
  }
}

function paintCells(
  context: CanvasRenderingContext2D,
  batch: Extract<ChartFrameBatch, { type: 'cell' }>,
  appearance: ChartPaintStyle,
  base: ChartMarkStyles['cell'],
  plot: ChartPlotRect | undefined,
  highlight?: MarkHighlighter,
  datumStyle?: PaintMarkStyles,
) {
  const { cells, reduction, markOpacity } = batch
  const { ramp, colors, ink } = appearance
  const opacity = context.globalAlpha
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
    outlineMark(context, appearance, cell?.stroke, cell?.strokeWidth, cell?.stroke ? 1 : 0)
    emphasizeMark(context, highlight?.(mark), colors)
  }
}

function paintArcs(
  context: CanvasRenderingContext2D,
  batch: Extract<ChartFrameBatch, { type: 'arc' }>,
  appearance: ChartPaintStyle,
  colorOf: (mark: number) => string,
  base: ChartMarkStyles['slice'],
  datumStyle?: PaintMarkStyles,
  highlight?: MarkHighlighter,
  progress = 1,
) {
  const { colors, ink } = appearance
  const { arcs } = batch
  const sweep = progress === 1 ? Infinity : arcs[4]! + (arcs[arcs.length - 1]! - arcs[4]!) * progress
  const opacity = context.globalAlpha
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
    context.fillStyle = ink(slice?.fill, colorOf(mark))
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
    outlineMark(context, appearance, slice?.stroke, slice?.strokeWidth, 2)
    emphasizeMark(context, highlight?.(mark), colors)
  }
}

const candleDirections = new WeakMap<object, Map<ChartProjectionBatchID, boolean>>()

/** Whether a candle closes at or above its open, cached per model so painting reads each candle once. */
function candleRises(model: Parameters<typeof getChartDatumInfo>[0] | undefined, id: ChartProjectionBatchID) {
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

/** Paint the candle bodies or wicks the chart owner projected, colored by direction. */
function paintCandles(
  context: CanvasRenderingContext2D,
  batch: ChartFrameBatch,
  datumAt: (mark: number) => ChartProjectionBatchID | undefined,
  model: Parameters<typeof getChartDatumInfo>[0] | undefined,
  appearance: ChartPaintStyle,
  opacity: number,
  plot: ChartPlotRect | undefined,
  highlight: ((index: number) => MarkEmphasis) | undefined,
  group: ChartEmphasisGroup | undefined,
) {
  const { rise, fall, colors, options, ink } = appearance
  const base = chartMarkStyle(options, 'candle', 'candles')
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
      outlineMark(context, appearance, candle?.wickStroke, wick, 1, color)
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
    outlineMark(context, appearance, candle?.stroke, candle?.strokeWidth, candle?.stroke ? 1 : 0)
    emphasizeMark(context, highlight?.(mark), colors)
  }
}

type ChartProjectionBatchID = ChartProjection['identities'][number]

/** Marks and axes move by the motion of the chart. The grid lines of an axis fade by themselves. */
interface ChartUpdateAnimation {
  kind: 'update'
  motion: ChartMotion | null
  grid: { from: GridOpacity; to: GridOpacity; start: number; end: number }
  end: number
}

interface ChartMarkAnimation {
  kind: 'marks'
  projection: ChartProjection
  frame: ChartFrame
  grid: GridOpacity | undefined
  from: number
  to: 0 | 1
  start: number
  end: number
}

interface ChartViewportMotion {
  enterDelay?: () => number | undefined
  leave?: () => boolean
  threshold?: () => number
}

function hasChartMarks(projection: ChartProjection) {
  return projection.batches.some(batch => batch.identityIndices.length > 0)
}

function chartPaintSeries(frame: ChartFrame) {
  const series: ChartID[] = []
  for (const batch of frame.batches) {
    if (batch.departing) continue
    const id = getChartFrameLayerID(frame, batch)
    if (id !== undefined && !series.includes(id)) series.push(id)
  }
  return series
}

function chartDatumSeries(frame: ChartFrame, id: ChartID | undefined) {
  if (id === undefined) return
  const index = frame.identities.indexOf(id)
  if (index < 0) return
  for (const batch of frame.batches) {
    if (!batch.departing && batch.identityIndices.includes(index)) return getChartFrameLayerID(frame, batch)
  }
  return undefined
}

export function createUIChartRenderer(
  getCanvas: () => HTMLCanvasElement | null,
  getController: () => ChartRootSlotProps['controller'] | undefined,
  shouldAnimate: () => boolean,
  getGrid: () => ChartGrid,
  getTickFormatter: () => ChartTickFormatter | undefined,
  motion: ChartViewportMotion = {},
  overlay: NonNullable<ChartDOM['overlay']> = chartOverlayDefaults,
  getStyles?: () => ChartStylePresentation,
  getSeriesIDs?: () => ChartFrame['layerIDs'],
  isPointerNavigating: () => boolean = () => false,
  isHoverSuspended: () => boolean = () => false,
  emphasis?: ChartEmphasisSource,
  getFormatting: () => ChartFormatting = () => defaultTemporalFormatting,
  names?: ChartMarkNames,
): Renderer & { handleCommand(command: ChartCommand): void; refreshAppearance(): void; refreshEmphasis(): void; paintPending(): void } {
  let formats: ChartFormats | undefined
  const axisFormats = (): ChartFormats => {
    const { locale, timeZone } = getFormatting()
    if (formats?.locale !== locale || formats.timeZone !== timeZone) formats = createChartFormats({ locale, timeZone })
    return formats
  }
  let canvas: HTMLCanvasElement | null = null
  let context: CanvasRenderingContext2D | null = null
  let root: HTMLElement | null = null
  let stopObserving: (() => void) | undefined
  let observedThreshold: number | undefined
  let visible = true
  let inRange = true
  let needsPaint = false
  let style: ChartPaintStyle | undefined
  let paintFont: { requested: string; applied: string } | undefined
  let axisLayer: OffscreenCanvasRenderingContext2D | null | undefined
  let tickTexts: ChartTickTexts | undefined
  let drawCalls = 0
  let shown: ChartFrame | undefined
  let target: ChartProjection | undefined
  let targetDefinition: ChartFrame['definition']
  let shownGrid: GridOpacity | undefined
  let targetGrid: GridOpacity | undefined
  let lastView: ChartState['view'] | undefined
  let viewPhase: ViewPhase | undefined
  let frameId: number | undefined
  let delayId: number | undefined
  let animation: ChartMarkAnimation | ChartUpdateAnimation | undefined
  let stopMotionPreference: (() => void) | undefined
  let entered = false
  let markProgress = 0
  const recede = createChartSeriesRecede()
  const planMotion = createChartMotionPlanner({
    duration: kind => updateDuration(kind === 'categories' ? '--opus-chart-category-duration' : '--opus-chart-update-duration'),
  })
  let recedeFrame: number | undefined
  // The highlight band glides to the marks a tooltip describes and fades as it appears or leaves.
  let band: ChartEmphasisBand | undefined
  let bandOpacity = 0
  let bandTime = 0
  let bandMoving = false

  function repaintShown() {
    // A running mark or update animation repaints on its next frame.
    if (!animation && visible && shown && shownGrid) paint(shown, shownGrid, markProgress)
  }

  function scheduleRecede() {
    const view = canvas?.ownerDocument.defaultView
    if (!view || recedeFrame !== undefined) return
    const step = () => {
      recedeFrame = undefined
      repaintShown()
      // The repaint may already have scheduled the next frame for a moving band.
      // A running mark animation repaints the band itself, and a hidden chart waits for its next paint.
      if (recedeFrame === undefined && (recede.running(view.performance.now()) || (bandMoving && visible && !animation))) {
        recedeFrame = view.requestAnimationFrame(step)
      }
    }
    recedeFrame = view.requestAnimationFrame(step)
  }

  function advanceBand(target: ChartEmphasisBand | undefined, now: number) {
    const elapsed = Math.min(64, Math.max(0, now - bandTime))
    bandTime = now
    const reduced = !canvas || prefersReducedMotion(canvas.ownerDocument) || style?.motion === false
    let settled = true
    if (target) {
      if (!band || bandOpacity <= 0 || reduced) band = target
      else ({ geometry: band, settled } = followChartTooltip(band, target, elapsed))
    }
    const goal = target ? 1 : 0
    bandOpacity = reduced ? goal : goal > bandOpacity
      ? Math.min(1, bandOpacity + elapsed / chartBandFadeTime) : Math.max(0, bandOpacity - elapsed / chartBandFadeTime)
    if (bandOpacity <= 0) band = undefined
    bandMoving = !settled || bandOpacity !== goal
    if (bandMoving && !animation) scheduleRecede()
  }

  function refreshFocusEmphasis() {
    // Focus moves after focusout, so read the new active element once it settles.
    queueMicrotask(repaintShown)
  }

  function stopAnimation() {
    const view = canvas?.ownerDocument.defaultView
    animation = undefined
    stopMotionPreference?.()
    stopMotionPreference = undefined
    if (delayId !== undefined) view?.clearTimeout(delayId)
    if (frameId !== undefined) view?.cancelAnimationFrame(frameId)
    delayId = undefined
    frameId = undefined
  }

  function settle() {
    if (!animation && !needsPaint) return
    stopAnimation()
    if (target) paintFinal(target)
  }

  function settleEnter() {
    if (inRange && animation?.kind === 'marks' && animation.to === 1) settle()
  }

  function isChartTarget(node: EventTarget | null) {
    return node === root || (node instanceof HTMLElement && node.matches('[role="option"]')
      && node.closest('[data-scope="chart"][data-part="root"]') === root)
  }

  function settleForChartFocus(event: FocusEvent) {
    if (isChartTarget(event.target)) settleEnter()
  }

  function observeViewport() {
    const threshold = motion.threshold?.() ?? 0
    if (!canvas || threshold === observedThreshold) return
    stopObserving?.()
    observedThreshold = threshold
    stopObserving = observeElementIntersection(canvas, entries => {
      for (const entry of entries) {
        const nextVisible = entry.isIntersecting
        const nextInRange = nextVisible && entry.intersectionRatio >= threshold
        if (visible === nextVisible && inRange === nextInRange) continue
        visible = nextVisible
        inRange = nextInRange
        if (!visible) {
          needsPaint ||= animation !== undefined || motion.leave?.() === true
          if (motion.leave?.()) {
            entered = false
            markProgress = 0
          }
          stopAnimation()
          style = undefined
          axisLayer = undefined
        } else if (target && !paintMarkMotion(target) && needsPaint) {
          paintFinal(target)
        }
      }
    }, threshold > 0 ? { threshold: [0, threshold] } : undefined)
    if (!stopObserving) visible = inRange = true
  }

  function attach(element: HTMLCanvasElement | null) {
    stopAnimation()
    stopObserving?.()
    stopObserving = undefined
    observedThreshold = undefined
    root?.removeEventListener('focusin', settleForChartFocus, true)
    root?.removeEventListener('focusin', refreshFocusEmphasis)
    root?.removeEventListener('focusout', refreshFocusEmphasis)
    if (recedeFrame !== undefined) canvas?.ownerDocument.defaultView?.cancelAnimationFrame(recedeFrame)
    recedeFrame = undefined
    canvas = element
    root = canvas?.closest<HTMLElement>('[data-opus-chart-themed]') ?? null
    context = canvas?.getContext('2d') ?? null
    // Pointing at or pressing on the chart lets its entrance finish; pointer navigation paints
    // immediately on its own render. Keyboard focus still settles marks so the cursor ring lands on them.
    root?.addEventListener('focusin', settleForChartFocus, true)
    root?.addEventListener('focusin', refreshFocusEmphasis)
    root?.addEventListener('focusout', refreshFocusEmphasis)
    shown = undefined
    target = undefined
    targetDefinition = undefined
    shownGrid = undefined
    targetGrid = undefined
    lastView = undefined
    viewPhase = undefined
    style = undefined
    paintFont = undefined
    axisLayer = undefined
    needsPaint = false
    visible = inRange = false
    markProgress = 0
  }

  function paint(projection: ChartFrame, visibility = gridOpacity(projection.layout, getGrid()), progress = 1) {
    const { viewport, layout, batches, identities, radialGuides } = projection
    if (!canvas || !context) return
    needsPaint = false
    markProgress = progress
    canvas.toggleAttribute('data-opus-chart-marks-hidden', progress === 0 && !inRange)
    shown = projection
    shownGrid = visibility
    const controller = getController()
    const state = controller?.getSnapshot().state
    const selection = state?.selection
    const selected = selection?.type === 'points' && selection.ids.length ? new Set(selection.ids) : undefined
    const sharedTooltip = root?.hasAttribute('data-opus-chart-shared-tooltip') === true
    const group = sharedTooltip && !isHoverSuspended() ? emphasis?.group?.() : undefined
    const inspected = emphasis?.inspected?.()
    const active = isHoverSuspended() || sharedTooltip ? undefined
      : (inspected !== undefined ? inspected : state?.activeDatum) ?? undefined
    const cursor = state?.cursor ?? undefined
    const now = canvas.ownerDocument.defaultView?.performance.now() ?? 0
    const paintedSeries = chartPaintSeries(projection)
    const pointedSeries = emphasis?.series?.()
    // Other series recede for what a tooltip describes or the keyboard focuses, not for a bare pointer hover.
    const focusedDatum = sharedTooltip || isHoverSuspended() ? undefined
      : inspected ?? (root?.contains(root.ownerDocument.activeElement) ? cursor : undefined)
    const focusSeries = paintedSeries.length < 2 ? undefined
      : pointedSeries !== undefined && paintedSeries.includes(pointedSeries) ? pointedSeries
        : chartDatumSeries(projection, focusedDatum)
    if (recede.set(focusSeries, paintedSeries, now, !prefersReducedMotion(canvas.ownerDocument) && style?.motion !== false)) {
      emphasis?.onFocusChange?.(focusSeries)
      scheduleRecede()
    }
    const hasEmphasis = selected !== undefined || active !== undefined || cursor !== undefined || group !== undefined
    const emphasisFor = (id: ChartProjectionBatchID | undefined): MarkEmphasis => {
      if (id === undefined) return
      if (selected?.has(id)) return 'selected'
      if (id === active) return 'active'
      if (id === cursor) return 'hover'
      if (group?.ids.has(id)) return 'inspect'
      return undefined
    }
    root?.toggleAttribute('data-opus-chart-region', progress > 0 && !!selection && selection.type !== 'points')
    const appearance = style ??= readChartPaintStyle(canvas, projection, getStyles?.())
    const { palette, colors, histogram, kind, customPalette, options, ink } = appearance
    const { width, height } = viewport
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    context.clearRect(0, 0, width, height)
    const plot = layout?.plot
    const stackJoins = plot && progress > 0 ? stackedBarJoins(projection, plot, progress, options) : undefined
    const plotClip = plot && new Path2D()
    if (layout && plot && plotClip) {
      if (overlay.grid === 'renderer') paintGrid(context, layout, appearance, visibility)
      plotClip.rect(plot.x, plot.y, plot.width, plot.height)
    }
    if (radialGuides && overlay.grid === 'renderer' && getGrid() !== 'none') paintRadialGrid(context, radialGuides, appearance)
    advanceBand(isHoverSuspended() ? undefined : emphasis?.band?.(), now)
    if (plot && plotClip && band && progress > 0) paintEmphasisBand(context, plotClip, band, bandOpacity, appearance)
    if (plot && group?.guide && progress > 0) paintGroupGuide(context, plot, group, appearance)
    // Marks without their own reveal fade in, and lines and arcs sweep with a gentle start and finish.
    const fade = chartEaseOut(progress)
    const sweep = chartEaseInOut(progress)
    const lineReveal = progress > 0 && progress < 1 ? new Path2D() : undefined
    lineReveal?.rect(plot?.x ?? 0, plot?.y ?? 0, (plot?.width ?? width) * sweep, plot?.height ?? height)

    const verticalAxis = layout?.axes.find(({ axis }) => axis.orientation === 'y')
    const bottom = layout ? layout.plot.y + layout.plot.height : height
    drawCalls = 0
    for (const batch of progress > 0 ? batches : []) {
      const series = getChartFrameLayerID(projection, batch)
      const batchOpacity = (batch.batchOpacity ?? 1) * (focusSeries === undefined ? 1 : recede.opacity(series, now))
      if (batchOpacity <= 0) continue
      drawCalls++
      const highlight = hasEmphasis && !batch.departing
        ? (index: number) => emphasisFor(identities[batch.identityIndices[index]!])
          ?? (batch.type === 'polygon' && batch.otherIdentityIndices ? emphasisFor(identities[batch.otherIdentityIndices[index]!]) : undefined)
        : undefined
      const color = palette[batch.layerIndex % palette.length]!
      const datumAt = (mark: number) => getChartFrameDatumID(projection, batch, mark)
      const details = chartMarkDetails(batch.departing ?? projection)
      const ownColor = (mark: number) =>
        palette[(details?.get(datumAt(mark)!)?.colorIndex ?? batch.identityIndices[mark]!) % palette.length]!
      const datumStyle: PaintMarkStyles | undefined = options?.byID?.size
        ? (index: number) => {
          const id = datumAt(index)
          return id === undefined ? undefined : options.byID?.get(id)
        }
        : undefined
      const pointDatumStyle = appearance.datumKinds?.has('point') ? datumStyle : undefined
      const definition = getChartFrameDefinition(projection, batch)
      const layer = definition?.layers[batch.layerIndex]
      context.fillStyle = color
      context.save()
      if (plotClip && batch.type !== 'polyline') context.clip(plotClip)
      context.strokeStyle = color
      context.globalAlpha = batchOpacity
      if (layer?.kind === 'candlestick') {
        if (lineReveal) context.clip(lineReveal)
        // The wicks of a chart at rest end at its plot. On their way they also cross its edge.
        if (plot && batch.type === 'polyline' && projection.progress !== undefined) {
          const overflow = chartStyleNumber(chartMarkStyle(options, 'candle', 'candles')?.wickWidth, 1) / 2
          const wickClip = new Path2D()
          wickClip.rect(plot.x - overflow, plot.y, plot.width + overflow * 2, plot.height)
          context.clip(wickClip)
        }
        paintCandles(context, batch, datumAt, definition?.model, appearance, batchOpacity, plot, highlight, group)
        context.restore()
        continue
      }
      const line = batch.type === 'polyline' || layer?.kind === 'waterfall' ? chartMarkStyle(options, 'line', series) : undefined
      if (batch.type === 'polyline') {
        if (lineReveal) context.clip(lineReveal)
        const boxStrokes = layer?.kind === 'box'
        const baseWidth = chartStyleNumber(line?.width, boxStrokes ? 2 : 2.5)
        const lineWidth = baseWidth > 0 && focusSeries !== undefined && series === focusSeries
          ? baseWidth + chartFocusedLineWidth : baseWidth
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
        context.globalAlpha = batchOpacity * lineOpacity
        let area: LineArea | undefined
        const areaStyle = chartMarkStyle(options, 'area', series)
        if (areaStyle && (layer === undefined ? batch.hit !== 'radial' : layer.kind === 'line')) {
          const axisID = layer?.yAxis ?? getChartDataBatch(projection, batch)?.yAxisID
          const axis = layout?.axes.find(({ axis }) => axis.id === axisID) ?? verticalAxis
          area = {
            baseline: Math.max(plot?.y ?? 0, Math.min(bottom, axis?.geometryScale.normalize(0) ?? bottom)),
            fill: ink(areaStyle.fill, color),
            opacity: batchOpacity * chartStyleNumber(areaStyle.opacity, 0.23, 1),
          }
        }
        const lineColors = line?.stroke || customPalette || kind === 'radar' || kind === 'distribution' || layer?.kind === 'line' ? undefined : batch.draw?.colors
        paintLine(context, batch, plot, area, lineColors, lineWidth > 0 && lineOpacity > 0, dash.length > 0)
      } else if (batch.type === 'point') {
        context.globalAlpha = fade * batchOpacity
        paintPoints(context, batch, appearance, chartMarkStyle(options, 'point', series), color, plot, highlight, pointDatumStyle)
      } else if (batch.type === 'rectangle') {
        const { rectangles } = batch
        const hierarchy = kind === 'hierarchy'
        const interval = kind === 'interval' || layer?.kind === 'interval'
        const waterfall = layer?.kind === 'waterfall'
        const markColors = customPalette || hierarchy || interval || kind === 'distribution' || layer?.kind === 'bar' ? undefined : batch.colors
        const bar = plot !== undefined && (layer ? layer.kind === 'bar' : batch.hit !== 'exact')
        const horizontalBars = batch.hit ? batch.hit === 'category-y' : verticalAxis?.axis.scale === 'categorical'
        const markKind = hierarchy ? 'tile' : interval ? 'interval' : bar || waterfall ? 'bar' : kind === 'sankey' ? 'node' : 'box'
        const base = chartMarkStyle(options, markKind, series)
        const stacked = typeof layer?.barPlacement === 'object'
        const box = layer?.kind === 'box'
        const opacity = batchOpacity * (bar ? 1 : fade)
        context.globalAlpha = opacity
        const barZero = bar && progress < 1 ? barValueZero(projection, batch, layer, horizontalBars) : undefined
        const categoryScale = layer?.barSlot || layer?.barBodies
          ? layout?.axes.find(({ axis }) => axis.id === (horizontalBars ? layer.yAxis : layer.xAxis))?.geometryScale : undefined
        const categoryStep = categoryScale ? (categoryScale.normalize(1) ?? 0) - (categoryScale.normalize(0) ?? 0) : 0
        const barSlotSize = layer?.barBodies ? Math.abs(categoryStep) / layer.barBodies.slots.length : 0
        const joins = stackJoins?.get(batch)
        // The ends of the bars that the next connector may start from, and how much each of them does: a bar that joins
        // or leaves takes its place between two others only as far as it is there.
        const balances: { x: number; y: number; share: number }[] = []
        // Bars on their way out come last in their batch, and the connectors follow the bars from left to right.
        const order = waterfall && batch.retained?.size
          ? Array.from(batch.identityIndices, (_, mark) => mark * CHART_RECTANGLE_STRIDE).sort((first, second) => rectangles[first]! - rectangles[second]!) : undefined
        for (let place = 0; place < rectangles.length; place += CHART_RECTANGLE_STRIDE) {
          const index = order?.[place / CHART_RECTANGLE_STRIDE] ?? place
          const width = rectangles[index + 2]!
          const height = rectangles[index + 3]!
          if (width <= 0 || (height <= 0 && !waterfall)) continue
          const mark = index / CHART_RECTANGLE_STRIDE
          const datumMark = datumStyle?.(mark)?.[markKind]
          const rectangle = mergeChartMarkStyle(base, datumMark)
          const strength = (batch.markOpacity?.[mark] ?? 1) * chartStyleNumber(rectangle?.opacity, 1, 1)
            * (group && !group.ids.has(datumAt(mark)!) ? chartGroupRecededOpacity : 1)
          if (strength <= 0) continue
          context.globalAlpha = opacity * strength
          const tile = details?.get(datumAt(mark)!)?.tile
          const shortSide = horizontalBars ? height : width
          const widthStyle = stacked ? options?.bar : rectangle
          const insetX = waterfall ? chartStepInset(width, rectangle, 'waterfall') : 0
          const insetY = interval ? chartStepInset(height, rectangle, 'interval') : 0
          let x = rectangles[index]! + insetX
          let y = rectangles[index + 1]! + insetY
          let barWidth = width - insetX * 2
          let barHeight = height - insetY * 2
          if (bar) {
            const sized = datumMark && ('widthRatio' in datumMark || 'maxWidth' in datumMark)
            const [start, thickness] = layer?.barBodies
              ? chartBodySpan(horizontalBars ? y : x, shortSide, barSlotSize, sized && !stacked ? rectangle : undefined)
              : chartBarSpan(horizontalBars ? y : x, shortSide, widthStyle,
                { adjoining: histogram, slot: layer?.barSlot, ascending: categoryStep >= 0 })
            if (horizontalBars) [y, barHeight] = [start, thickness]
            else [x, barWidth] = [start, thickness]
          }
          if (bar && progress < 1) {
            const reveal = chartRevealProgress(progress, barRevealOffset(plot, rectangles[index]!, rectangles[index + 1]!, width, height, horizontalBars))
            if (reveal <= 0) continue
            if (horizontalBars) {
              x = revealBarStart(x, barWidth, barZero, true, reveal)
              barWidth *= reveal
            } else {
              y = revealBarStart(y, barHeight, barZero, false, reveal)
              barHeight *= reveal
            }
          }
          let fill = chartMarkColor(markColors, mark) ?? color
          const model = waterfall ? getChartFrameDefinition(projection, batch, mark)?.model : undefined
          if (model) {
            const info = getChartDatumInfo(model, datumAt(mark)!)
            const change = info?.role === 'change'
            const falls = batch.turning?.has(mark) ? !batch.turning.get(mark)
              : change ? (info?.delta ?? 0) < 0 : (info?.balance ?? 0) < 0
            const endpoint = falls ? y + barHeight : y
            const start = change ? (falls ? y : y + barHeight) : endpoint
            fill = appearance.waterfall[change ? (falls ? 1 : 0) : 2]!
            const connectorWidth = chartStyleNumber(line?.width, 1)
            for (const balance of balances) {
              // On the way two bars can stand apart that meet in the end, and their connector appears as they do.
              const apart = Math.abs(balance.y - start)
              const meeting = projection.progress === undefined ? (apart < 1 ? 1 : 0) : Math.max(0, 1 - apart / 12)
              if (!meeting || !connectorWidth) continue
              context.save()
              context.strokeStyle = ink(line?.stroke, appearance.label)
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
            balances.push({ x: x + barWidth, y: endpoint, share })
            if (barHeight < 2) {
              y -= 1
              barHeight = 2
            }
          }
          if (!barWidth || !barHeight || !intersectsChartPlot(plot, x, y, barWidth, barHeight)) continue
          context.beginPath()
          const radius = chartStyleNumber(rectangle?.cornerRadius, hierarchy ? 8 : interval ? 6 : bar ? (histogram ? 2 : 4) : waterfall ? 4 : box ? 2 : 0)
          const joined = joins?.[mark]
          context.roundRect(x, y, barWidth, barHeight, joined ? joinedBarRadii(radius, joined, horizontalBars) : radius)
          if (hierarchy) fill = ink(tile && options?.byID?.get(tile.branch)?.tile?.fill, ownColor(mark))
          fill = ink(rectangle?.fill, fill)
          const emphasis = highlight?.(mark)
          if (box) {
            // A tinted body keeps the median stroke, drawn in the series color, readable inside the box.
            // The pointed box deepens its tint instead of taking a focus ring, which stays for the keyboard cursor.
            const pointed = emphasis === 'active'
            context.fillStyle = rectangle?.fill ? fill : `color-mix(in oklab, ${fill} ${pointed ? 38 : 20}%, ${colors.surface})`
            context.fill()
            outlineMark(context, appearance, rectangle?.stroke, rectangle?.strokeWidth, pointed ? 2 : 1.5, fill)
            if (!pointed) emphasizeMark(context, emphasis, colors)
            continue
          } else if (hierarchy || interval) {
            context.fillStyle = rectangle?.fill ? fill : `color-mix(in oklab, ${fill} ${tile?.group ? 11 : hierarchy ? 24 : 29}%, ${colors.surface})`
            context.fill()
            const borderTone = tile?.group ? 58 : hierarchy ? 42 : 48
            outlineMark(context, appearance, rectangle?.stroke, rectangle?.strokeWidth, 1,
              `color-mix(in oklab, ${fill} ${borderTone}%, ${colors.surface})`)
          } else {
            context.fillStyle = fill
            context.fill()
            outlineMark(context, appearance, rectangle?.stroke, rectangle?.strokeWidth, rectangle?.stroke ? 1 : 0)
          }
          emphasizeMark(context, emphasis, colors)
        }
      } else if (batch.type === 'cell') {
        context.globalAlpha = fade * batchOpacity
        paintCells(context, batch, appearance, chartMarkStyle(options, 'cell', series), plot, highlight, datumStyle)
      } else if (batch.type === 'polygon') {
        paintPolygon(context, batch, color, appearance, fade * batchOpacity,
          chartMarkStyle(options, kind === 'sankey' ? 'link' : 'area', series), datumStyle, highlight, ownColor)
      } else {
        const arcColors = customPalette || kind === 'hierarchy' || layer?.kind === 'pie' || layer?.kind === 'donut' ? undefined : batch.colors
        paintArcs(context, batch, appearance, mark => chartMarkColor(arcColors, mark) ?? ownColor(mark),
          chartMarkStyle(options, 'slice', series), datumStyle, highlight, sweep)
      }
      context.restore()
      if (batch.type === 'polyline' && batch.offsets.length > 1) {
        context.save()
        context.globalAlpha = batchOpacity
        if (lineReveal) {
          context.clip(lineReveal)
        }
        paintLineMarkers(context, batch, appearance, chartMarkStyle(options, 'point', series),
          ink(line?.stroke, color), highlight, layout?.plot, pointDatumStyle,
          // A point appears and goes with the spoke it lies on.
          radialGuides && (mark => radialGuides.spokes[mark]?.opacity ?? 1))
        context.restore()
      }
    }
    if (group?.markers && progress > 0) {
      context.save()
      context.setLineDash([])
      for (const { x, y, layerIndex } of group.markers) {
        const series = projection.definition?.layers[layerIndex]?.id ?? projection.layerRevisions?.[layerIndex]?.layerID
        context.fillStyle = ink(chartMarkStyle(options, 'area', series)?.fill, palette[layerIndex % palette.length]!)
        context.beginPath()
        context.arc(x, y, 3.3 + inspectedPointGrowth, 0, Math.PI * 2)
        context.fill()
        outlineMark(context, appearance, undefined, undefined, 2)
      }
      context.restore()
    }
    const hasAxes = (layout || radialGuides) && overlay.axes === 'renderer'
    if (hasAxes || (names && progress > 0)) {
      // Measuring text on the display canvas can force document layout whenever
      // the chart DOM or adjacent content changes during a transition.
      if (axisLayer === undefined && (animation || names)) {
        const Offscreen = canvas.ownerDocument.defaultView?.OffscreenCanvas
        axisLayer = Offscreen ? new Offscreen(canvas.width, canvas.height).getContext('2d') : null
      }
      const axes = axisLayer ?? context
      if (axisLayer) {
        const layer = axisLayer.canvas
        if (layer.width !== canvas.width) layer.width = canvas.width
        if (layer.height !== canvas.height) layer.height = canvas.height
        axes.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
        axes.clearRect(0, 0, width, height)
        axes.direction = appearance.direction
      }
      // Setting a Canvas font can force layout. Keep it across paints and
      // restore it when resizing the bitmap has reset the context state.
      if (paintFont?.requested !== appearance.font || axes.font !== paintFont.applied) {
        axes.font = appearance.font
        paintFont = { requested: appearance.font, applied: axes.font }
      }
      if (hasAxes) {
        const formats = axisFormats()
        const titled = canvas.parentElement?.classList.contains('opus-chart-plot__stage') === true
        if (layout) tickTexts = paintAxes(axes, layout, appearance, titled, formats, getTickFormatter(), tickTexts)
        if (radialGuides) paintRadialAxes(axes, radialGuides, appearance, width, formats)
      }
      if (progress > 0) names?.paint(axes, projection, { style: appearance, reveal: fade })
      if (axisLayer) context.drawImage(axisLayer.canvas, 0, 0, width, height)
    }
  }

  function alignFrame(projection: ChartProjection, definition = targetDefinition): ChartFrame {
    // Temporal ticks already sit on clock multiples, so they stay put while the domain moves.
    const frame = projection
    const layerIDs = getSeriesIDs?.()
    return definition || layerIDs
      ? {
        ...frame,
        ...(definition === undefined ? {} : { definition }),
        ...(layerIDs === undefined ? {} : { layerIDs }),
      }
      : frame
  }

  function hideMarks() {
    return !inRange && (motion.leave?.() === true || (!entered && motion.enterDelay?.() !== undefined))
  }

  function paintFinal(projection: ChartProjection) {
    const hidden = hideMarks()
    const hasMarks = !hidden && hasChartMarks(projection)
    entered = !hidden && (entered || hasMarks)
    paint(alignFrame(projection), undefined, hasMarks ? 1 : 0)
  }

  function progressAt(transition: ChartMarkAnimation, now: number) {
    const elapsed = delayId === undefined ? now - transition.start : 0
    const fraction = Math.min(1, Math.max(0, elapsed / (transition.end - transition.start)))
    // Progress stays linear in time; painting eases each mark from its own start.
    return transition.from + (transition.to - transition.from) * fraction
  }

  function paintMarkFrame(transition: ChartMarkAnimation, now: number) {
    const progress = progressAt(transition, now)
    if (progress > 0) entered = true
    paint(transition.frame, transition.grid, progress)
  }

  function paintMarkMotion(projection: ChartProjection, appearanceChanged = false) {
    const hidden = hideMarks()
    const previous = animation?.kind === 'marks' ? animation : undefined
    const enterDelay = motion.enterDelay?.()
    const leave = motion.leave?.() === true
    if (!hidden && !previous && (entered || (enterDelay === undefined && !leave))) return false

    const view = canvas?.ownerDocument.defaultView
    const enabled = hidden ? leave : enterDelay !== undefined
    if (!enabled || !canvas || !view || !hasChartMarks(projection) || prefersReducedMotion(canvas.ownerDocument)) {
      stopAnimation()
      paintFinal(projection)
      return true
    }
    const now = view.performance.now()
    const to = hidden ? 0 : 1
    if (previous?.to === to) {
      if (previous.projection !== projection || appearanceChanged) {
        previous.projection = projection
        previous.frame = alignFrame(projection)
        previous.grid = targetGrid
      }
      paintMarkFrame(previous, now)
      return true
    }
    const from = previous ? progressAt(previous, now) : markProgress
    const durationToken = to === 1 ? '--opus-chart-enter-duration' : '--opus-chart-leave-duration'
    const duration = (style ??= readChartPaintStyle(canvas, projection, getStyles?.())).duration[durationToken] * Math.abs(to - from)
    const current = animation?.kind === 'update' ? { frame: updateFrame(animation, now), grid: updateGrid(animation, now) } : previous
    stopAnimation()
    if (!Number.isFinite(duration) || duration <= 0) {
      paintFinal(projection)
      return true
    }
    const transition: ChartMarkAnimation = {
      kind: 'marks', projection, frame: current?.frame ?? alignFrame(projection), grid: current?.grid ?? targetGrid,
      from, to, start: now, end: now + duration,
    }
    animation = transition
    stopMotionPreference = observeReducedMotion(canvas.ownerDocument, reduced => { if (reduced) settle() })
    paintMarkFrame(transition, now)
    const delay = to === 1 && from === 0 ? enterDelay ?? 0 : 0
    if (delay === 0) frameId = view.requestAnimationFrame(drawAnimation)
    else {
      delayId = view.setTimeout(() => {
        delayId = undefined
        transition.start = view.performance.now()
        transition.end = transition.start + duration
        frameId = view.requestAnimationFrame(drawAnimation)
      }, delay)
    }
    return true
  }

  /** Reads the theme for the target of an update, once for each update that moves. */
  function updateDuration(token: '--opus-chart-category-duration' | '--opus-chart-update-duration') {
    return canvas && target ? (style ??= readChartPaintStyle(canvas, alignFrame(target), getStyles?.())).duration[token] : 0
  }

  function updateFrame({ motion }: ChartUpdateAnimation, now: number) {
    return motion && now < motion.end ? motion.at(now) : alignFrame(target!)
  }

  function updateGrid({ grid: { from, to, start, end } }: ChartUpdateAnimation, now: number): GridOpacity {
    const eased = end > start ? chartEaseOut(Math.min(1, Math.max(0, (now - start) / (end - start)))) : 1
    return {
      x: from.x + (to.x - from.x) * eased,
      y: from.y + (to.y - from.y) * eased,
      categorical: from.categorical + (to.categorical - from.categorical) * eased,
    }
  }

  function drawAnimation(now: number) {
    frameId = undefined
    if (!animation || !target) return
    const enabled = animation.kind === 'marks'
      ? (animation.to === 1 ? motion.enterDelay?.() !== undefined : motion.leave?.()) : shouldAnimate()
    if (now >= animation.end || prefersReducedMotion(canvas?.ownerDocument) || !enabled) {
      settle()
      return
    }
    if (animation.kind === 'marks') paintMarkFrame(animation, now)
    else paint(updateFrame(animation, now), updateGrid(animation, now))
    frameId = canvas?.ownerDocument.defaultView?.requestAnimationFrame(drawAnimation)
  }

  function render(projection: ChartProjection, appearanceChanged = false) {
    const element = getCanvas()
    if (element !== canvas) attach(element)
    if (!canvas || !context) return
    observeViewport()

    const previousTarget = target
    const previousDefinition = targetDefinition
    const previousGrid = targetGrid
    const nextGrid = gridOpacity(projection.layout, getGrid())
    const gridChanged = !targetGrid || targetGrid.x !== nextGrid.x || targetGrid.y !== nextGrid.y
      || targetGrid.categorical !== nextGrid.categorical
    targetGrid = nextGrid
    const controller = getController()
    const currentView = controller?.getSnapshot().state.view
    const viewChanged = lastView !== currentView
    const directViewChange = viewChanged && viewPhase !== undefined && viewPhase !== 'settled'
    const settledViewChange = viewChanged && viewPhase === 'settled'
    lastView = currentView
    viewPhase = undefined
    target = projection
    targetDefinition = controller?.getDefinition() ?? undefined
    if (!visible) {
      needsPaint = true
      return
    }
    if (appearanceChanged) style = undefined
    if (isPointerNavigating()) {
      stopAnimation()
      paintFinal(projection)
      return
    }
    if (paintMarkMotion(projection, appearanceChanged)) return
    const view = canvas.ownerDocument.defaultView
    if (shouldAnimate() && view && isMotionEnabled(canvas) && previousTarget && shown && shownGrid) {
      const now = view.performance.now()
      const running = animation?.kind === 'update' && now < animation.end ? animation : undefined
      // Sample what is on screen at the time of the update, including the time since the last paint.
      const grid = running ? updateGrid(running, now) : animation && previousGrid ? previousGrid : shownGrid
      const from = running || animation ? alignFrame(previousTarget, previousDefinition) : shown
      const kept = style
      style = undefined
      const motion = planMotion(previousTarget, alignFrame(projection), {
        now,
        running: running?.motion ?? null,
        from,
        view: directViewChange ? 'moving' : settledViewChange ? 'settled' : undefined,
      })
      const continues = motion !== null && motion === running?.motion
      if (continues) style = kept
      if (continues && !gridChanged) {
        if (appearanceChanged) paint(shown, shownGrid)
        return
      }
      const fade = running && !gridChanged && !motion ? running.grid : {
        from: grid,
        to: nextGrid,
        start: now,
        end: motion && !continues ? motion.end : gridChanged ? now + updateDuration('--opus-chart-update-duration') : now,
      }
      const end = Math.max(fade.end, motion?.end ?? now)
      if (end > now) {
        animation = { kind: 'update', motion, grid: fade, end }
        if (motion && !continues) names?.move(projection)
        // Marks that do not move show their change at once, while the grid still fades.
        if (!motion) paint(updateFrame(animation, now), updateGrid(animation, now))
        frameId ??= view.requestAnimationFrame(drawAnimation)
        return
      }
    }
    style = undefined
    stopAnimation()
    paintFinal(projection)
  }

  return {
    capabilities: { canvas2d: true, webgl2: false, asynchronousGPUTiming: false },
    getDiagnostics: () => ({ mode: 'canvas2d', uploadedBytes: 0, drawCalls, liveResources: context ? 1 : 0 }),
    handleCommand(command) {
      if (command.type === 'view-phase' && command.changed) viewPhase = command.phase
      // Keyboard navigation finishes the entrance so the focused mark is drawn where it settles.
      else if (command.type === 'focus-datum') settle()
    },
    refreshAppearance() {
      if (target) render(target, true)
    },
    refreshEmphasis: repaintShown,
    render(projection) {
      render(projection)
    },
    paintPending() {
      if (needsPaint || animation?.kind === 'marks') settle()
    },
    flush: settle,
    disconnect: () => attach(null),
  }
}
