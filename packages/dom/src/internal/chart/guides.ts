import { chartTickPrecision, type ChartAxisLayout, type ChartTickPrecision } from '@sectile/chart/layout'
import type { ChartFrame, ChartFrameAxisLayout, ChartFramePlotLayout, ChartFrameRadialGuideLayout, ChartFrameTick } from '@sectile/chart/frame'
import type { ChartProjection } from '@sectile/chart/projection'
import type { DOMChartOverlayOptions } from './chart.contracts.js'
import { sameTuples, SVG_NAMESPACE } from './overlay-svg.js'

const MAXIMUM_OVERLAY_TICKS = 512
const MAXIMUM_LEGEND_ITEMS = 64
const FALLBACK_AXIS_SIGNIFICANT_DIGITS = 6

export type ChartGuideGroup = 'grid' | 'axes' | 'legend'

/** Draws the grid, the axes and the legend that belong to the page and not to the renderer. */
export class ChartGuides {
  readonly #document: Document
  readonly #owners: Required<DOMChartOverlayOptions>
  readonly #replace: (name: ChartGuideGroup, children: DocumentFragment | null) => void
  #gridLayout: ChartFramePlotLayout | undefined
  #axesLayout: ChartFramePlotLayout | undefined
  #radialGrid: ChartFrameRadialGuideLayout | undefined
  #radialAxes: ChartFrameRadialGuideLayout | undefined
  #legend: readonly LegendItem[] = []
  #legendWidth = 0

  public constructor(
    document: Document,
    owners: Required<DOMChartOverlayOptions>,
    replace: (name: ChartGuideGroup, children: DocumentFragment | null) => void,
  ) {
    this.#document = document
    this.#owners = owners
    this.#replace = replace
  }

  public render(projection: ChartProjection, frame: ChartFrame): void {
    const { layout, radialGuides } = frame
    if (this.#owners.grid === 'dom') {
      if (!sameGuideLayout(this.#gridLayout, layout, false) || !sameRadialGuideLayout(this.#radialGrid, radialGuides, false)) {
        this.#replace('grid', this.#build(projection, frame, 'grid'))
      }
      this.#gridLayout = layout
      this.#radialGrid = radialGuides
    }
    if (this.#owners.axes === 'dom') {
      if (!sameGuideLayout(this.#axesLayout, layout, true) || !sameRadialGuideLayout(this.#radialAxes, radialGuides, true)) {
        this.#replace('axes', this.#build(projection, frame, 'axes'))
      }
      this.#axesLayout = layout
      this.#radialAxes = radialGuides
    }
    if (this.#owners.legend === 'dom') {
      const { width } = projection.viewport
      const legend = legendItems(projection)
      if ((legend.length > 0 && width !== this.#legendWidth) || !sameTuples(this.#legend, legend)) {
        this.#replace('legend', legend.length === 0 ? null : buildLegend(this.#document, legend, width))
        this.#legend = legend
        this.#legendWidth = width
      }
    }
  }

  public clear(): void {
    this.#gridLayout = undefined
    this.#axesLayout = undefined
    this.#radialGrid = undefined
    this.#radialAxes = undefined
    this.#legend = []
  }

  #build(projection: ChartProjection, { layout, radialGuides: radial }: ChartFrame, name: 'grid' | 'axes'): DocumentFragment | null {
    if (radial === undefined && layout === undefined) return null
    const document = this.#document
    const fragment = document.createDocumentFragment()
    if (radial !== undefined) appendRadialGuides(document, fragment, name, radial)
    else if (layout !== undefined) layout.axes.forEach((axis, index) => {
      appendAxis(document, fragment, name, { axis, rest: projection.layout?.axes[index]?.ticks ?? axis.ticks, plot: layout.plot })
    })
    return fragment
  }
}

function sameGuideLayout(previous: ChartFramePlotLayout | undefined, next: ChartFramePlotLayout | undefined, labels: boolean): boolean {
  if (previous === next) return true
  if (previous === undefined || next === undefined || previous.axes.length !== next.axes.length) return false
  const { plot: a } = previous
  const { plot: b } = next
  if (a.x !== b.x || a.y !== b.y || a.width !== b.width || a.height !== b.height) return false
  return previous.axes.every((axis, index) => {
    const other = next.axes[index]
    if (other === undefined || axis.axis.orientation !== other.axis.orientation) return false
    if (labels && (axis.axis.side !== other.axis.side || axis.axis.scale !== other.axis.scale || axisLabel(axis) !== axisLabel(other))) return false
    if (axis.ticks === other.ticks) return true
    const ticks = sampledTicks(axis.ticks, MAXIMUM_OVERLAY_TICKS)
    const otherTicks = sampledTicks(other.ticks, MAXIMUM_OVERLAY_TICKS)
    return ticks.length === otherTicks.length && ticks.every((tick, index) => {
      const candidate = otherTicks[index]
      return candidate !== undefined && tick.position === candidate.position && (tick.opacity ?? 1) === (candidate.opacity ?? 1)
        && (!labels || tick.value === candidate.value)
    })
  })
}

function sameRadialGuideLayout(previous: ChartFrameRadialGuideLayout | undefined, next: ChartFrameRadialGuideLayout | undefined, labels: boolean): boolean {
  if (previous === next) return true
  if (previous === undefined || next === undefined || previous.center.x !== next.center.x || previous.center.y !== next.center.y
    || previous.ticks.length !== next.ticks.length) return false
  if (!previous.ticks.every((tick, index) => {
    const other = next.ticks[index]!
    return tick.position === other.position && (tick.opacity ?? 1) === (other.opacity ?? 1) && (!labels || tick.value === other.value)
  })) return false
  if (!labels) return true
  return previous.radius === next.radius && previous.spokes.length === next.spokes.length && previous.spokes.every((spoke, index) => {
    const other = next.spokes[index]!
    return spoke.label === other.label && spoke.x === other.x && spoke.y === other.y && (spoke.opacity ?? 1) === (other.opacity ?? 1)
  })
}

function appendRadialGuides(document: Document, fragment: DocumentFragment, name: 'grid' | 'axes', radial: ChartFrameRadialGuideLayout): void {
  const { center: { x, y }, radius, spokes, ticks } = radial
  if (name === 'grid') {
    for (const { position, opacity } of ticks) {
      if (position <= 0 || opacity === 0) continue
      const ring = document.createElementNS(SVG_NAMESPACE, 'circle')
      ring.setAttribute('cx', String(x)); ring.setAttribute('cy', String(y)); ring.setAttribute('r', String(position))
      ring.setAttribute('fill', 'none'); ring.setAttribute('stroke', 'currentColor'); ring.setAttribute('stroke-opacity', '0.12')
      ring.setAttribute('data-chart-overlay', 'radial-grid-ring')
      fragment.append(faded(ring, opacity))
    }
    return
  }
  for (const spoke of spokes) {
    if (spoke.opacity === 0) continue
    fragment.append(faded(svgLine(document, x, y, x + spoke.x * radius, y + spoke.y * radius, 'radial-spoke'), spoke.opacity))
    const text = svgText(document, spoke.label, 'radial-spoke-label')
    text.setAttribute('x', String(x + spoke.x * (radius + 10)))
    text.setAttribute('y', String(y + spoke.y * (radius + 10)))
    text.setAttribute('dominant-baseline', 'central')
    // A name lies outside its spoke, and moves over to the other side as the spoke passes the top or the bottom.
    const side = Math.round(Math.max(-1, Math.min(1, spoke.x / 0.3)) * 100) / 100
    text.setAttribute('text-anchor', side === -1 ? 'end' : side === 1 ? 'start' : 'middle')
    if (side % 1 !== 0) {
      text.style.transformBox = 'fill-box'
      text.style.transform = `translateX(${side * 50}%)`
    }
    fragment.append(faded(text, spoke.opacity))
  }
  for (const tick of ticks) {
    if (tick.opacity === 0) continue
    const text = svgText(document, String(Number(tick.value.toPrecision(7))), 'radial-tick-label')
    text.setAttribute('x', String(x + 5))
    text.setAttribute('y', String(y - tick.position + 4))
    fragment.append(faded(text, tick.opacity))
  }
}

function faded(element: SVGElement, opacity: number | undefined): SVGElement {
  if (opacity !== undefined && opacity < 1) element.setAttribute('opacity', String(opacity))
  return element
}

function appendAxis(
  document: Document,
  fragment: DocumentFragment,
  name: 'grid' | 'axes',
  { axis, rest, plot }: {
    readonly axis: ChartFrameAxisLayout
    /** The ticks the axis comes to rest with. */
    readonly rest: readonly ChartFrameTick[]
    readonly plot: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  },
): void {
  const horizontal = axis.axis.orientation === 'x'
  const right = axis.axis.side === 'right'
  const edge = right ? plot.x + plot.width : plot.x
  const direction = right ? 1 : -1
  if (name === 'axes') {
    fragment.append(svgLine(document, horizontal ? plot.x : edge, horizontal ? plot.y + plot.height : plot.y,
      horizontal ? plot.x + plot.width : edge, plot.y + plot.height, 'axis-baseline'))
  }
  const ticks = sampledTicks(axis.ticks, MAXIMUM_OVERLAY_TICKS)
  const precision = name === 'grid' ? null : axis.precision === undefined ? chartTickPrecision(axis, ticks) : axis.precision
  const restTicks = axis.ticks === rest ? ticks : sampledTicks(rest, MAXIMUM_OVERLAY_TICKS)
  const first = restTicks[0]?.value
  const last = restTicks[restTicks.length - 1]?.value
  const start = horizontal ? plot.x : plot.y
  const end = start + (horizontal ? plot.width : plot.height)
  for (const tick of ticks) {
    const { position, opacity } = tick
    // A tick on its way can still lie beyond the plot, or not have appeared yet.
    if (opacity !== undefined && (opacity <= 0 || position < start - 0.5 || position > end + 0.5)) continue
    if (name === 'grid') {
      fragment.append(faded(svgLine(document, horizontal ? position : plot.x, horizontal ? plot.y : position,
        horizontal ? position : plot.x + plot.width, horizontal ? plot.y + plot.height : position, 'grid-line'), opacity))
      continue
    }
    fragment.append(faded(svgLine(document,
      horizontal ? position : edge + direction * 4,
      horizontal ? plot.y + plot.height : position,
      horizontal ? position : edge,
      horizontal ? plot.y + plot.height + 4 : position,
      'axis-tick',
    ), opacity))
    const value = svgText(document, formatAxisTickValue(axis, tick.value, precision), 'axis-value')
    value.setAttribute('x', String(horizontal ? position : edge + direction * 8))
    value.setAttribute('y', String(horizontal ? plot.y + plot.height + 16 : position + 4))
    value.setAttribute('text-anchor', horizontal
      ? tick.value === first ? 'start' : tick.value === last ? 'end' : 'middle'
      : right ? 'start' : 'end')
    fragment.append(faded(value, opacity))
  }
  if (name === 'grid') return
  const labelText = axisLabel(axis)
  if (labelText === '') return
  const label = svgText(document, labelText, 'axis-label')
  if (horizontal) {
    label.setAttribute('x', String(plot.x + plot.width / 2))
    label.setAttribute('y', String(plot.y + plot.height + 34))
  } else {
    const x = right ? edge + 36 : Math.max(12, edge - 36)
    const y = plot.y + plot.height / 2
    label.setAttribute('x', String(x))
    label.setAttribute('y', String(y))
    label.setAttribute('transform', `rotate(${right ? 90 : -90} ${x} ${y})`)
  }
  label.setAttribute('text-anchor', 'middle')
  fragment.append(label)
}

function formatAxisTickValue(axis: ChartAxisLayout, value: number | string, precision: ChartTickPrecision | null): string {
  if (typeof value !== 'number' || (axis.axis.scale === 'categorical' && precision === null)) return String(value)
  if (precision?.kind === 'temporal') {
    const [date = '', time = ''] = new Date(value).toISOString().split('T')
    if (precision.clock === null) return date
    const clock = time.slice(0, precision.clock === 'minute' ? 5 : precision.clock === 'second' ? 8 : 12)
    return precision.date ? `${date.slice(-5)} ${clock}` : clock
  }
  return precision === null
    ? String(Number(value.toPrecision(FALLBACK_AXIS_SIGNIFICANT_DIGITS)))
    : String(Number(value.toFixed(precision.fractionDigits)))
}

type LegendItem = readonly [label: string, color: string]

function legendItems(projection: ChartProjection): LegendItem[] {
  const revisions = projection.layerRevisions
  if (revisions === undefined || revisions.length === 0) return []
  const items: LegendItem[] = []
  const count = Math.min(revisions.length, MAXIMUM_LEGEND_ITEMS)
  for (let index = 0; index < count; index += 1) {
    const revision = revisions[index]
    if (revision === undefined) continue
    const batch = projection.batches.find((candidate) => candidate.layerIndex === index)
    const color = batch?.colors
    items.push([String(revision.layerID), color === undefined ? 'currentColor' : rgbaBytes(color)])
  }
  return items
}

function buildLegend(document: Document, items: readonly LegendItem[], width: number): DocumentFragment {
  const fragment = document.createDocumentFragment()
  items.forEach(([name, color], index) => {
    const swatch = document.createElementNS(SVG_NAMESPACE, 'rect')
    swatch.setAttribute('x', String(Math.max(0, width - 136)))
    swatch.setAttribute('y', String(8 + index * 18))
    swatch.setAttribute('width', '10')
    swatch.setAttribute('height', '10')
    swatch.setAttribute('fill', color)
    const label = svgText(document, name, 'legend-label')
    label.setAttribute('x', String(Math.max(14, width - 120)))
    label.setAttribute('y', String(17 + index * 18))
    fragment.append(swatch, label)
  })
  return fragment
}

function sampledTicks(ticks: readonly ChartFrameTick[], maximum: number): readonly ChartFrameTick[] {
  if (ticks.length <= maximum) return ticks
  const step = Math.ceil(ticks.length / maximum)
  const output: ChartFrameTick[] = []
  for (let index = 0; index < ticks.length && output.length < maximum; index += step) output.push(ticks[index] as ChartFrameTick)
  return output
}

function axisLabel(axis: ChartAxisLayout): string {
  const label = axis.axis.label ?? ''
  const unit = axis.axis.unit === undefined ? '' : String(axis.axis.unit)
  return label === '' ? unit : unit === '' ? label : `${label} (${unit})`
}

function svgLine(document: Document, x1: number, y1: number, x2: number, y2: number, name: string): SVGLineElement {
  const line = document.createElementNS(SVG_NAMESPACE, 'line')
  line.setAttribute('x1', String(x1))
  line.setAttribute('y1', String(y1))
  line.setAttribute('x2', String(x2))
  line.setAttribute('y2', String(y2))
  line.setAttribute('data-chart-overlay', name)
  line.setAttribute('stroke', 'currentColor')
  line.setAttribute('stroke-opacity', name === 'grid-line' ? '0.12' : '0.55')
  return line
}

function svgText(document: Document, content: string, name: string): SVGTextElement {
  const text = document.createElementNS(SVG_NAMESPACE, 'text')
  text.textContent = content
  text.setAttribute('data-chart-overlay', name)
  text.setAttribute('fill', 'currentColor')
  text.setAttribute('font-size', '11')
  return text
}

function rgbaBytes(colors: Uint8Array): string {
  return `rgba(${colors[0]}, ${colors[1]}, ${colors[2]}, ${(colors[3] as number) / 255})`
}
