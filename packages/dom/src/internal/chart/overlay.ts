import type { StableID } from '@sectile/core'
import type { ChartState } from '@sectile/chart/interaction'
import { chartTickPrecision, type ChartAxisLayout, type ChartTickPrecision } from '@sectile/chart/layout'
import type { ChartFrame, ChartFrameAxisLayout, ChartFramePlotLayout, ChartFrameRadialGuideLayout, ChartFrameTick } from '@sectile/chart/motion'
import { getChartDataBatch, type ChartProjection } from '@sectile/chart/projection'
import type { DOMChartOverlayOptions } from './chart.contracts.js'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
const MAXIMUM_OVERLAY_TICKS = 512
const MAXIMUM_LEGEND_ITEMS = 64
const MAXIMUM_INTERACTION_MARKS = 512
const FALLBACK_AXIS_SIGNIFICANT_DIGITS = 6

interface OverlayPlacement {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

type OverlayGroup = 'grid' | 'axes' | 'legend' | 'interaction'
const GROUP_ORDER: readonly OverlayGroup[] = ['grid', 'axes', 'legend', 'interaction']

export class ChartOverlay<ID extends StableID> {
  readonly #root: HTMLElement
  readonly #svg: SVGSVGElement
  readonly #position: string
  readonly #owners: Required<DOMChartOverlayOptions>
  readonly #groups = new Map<OverlayGroup, SVGGElement>()
  readonly #markerIndex = new MarkerIndex<ID>()
  #placement: OverlayPlacement | undefined
  #width = 0
  #height = 0
  #gridLayout: ChartFramePlotLayout | undefined
  #axesLayout: ChartFramePlotLayout | undefined
  #radialGrid: ChartFrameRadialGuideLayout | undefined
  #radialAxes: ChartFrameRadialGuideLayout | undefined
  #legend: readonly LegendItem[] = []
  #legendWidth = 0
  #markers: readonly InteractionMark[] = []
  #active = true

  public constructor(root: HTMLElement, owners: Required<DOMChartOverlayOptions>) {
    this.#root = root
    this.#position = root.style.position
    this.#owners = owners
    let svg: SVGSVGElement | undefined
    try {
      if (root.ownerDocument.defaultView?.getComputedStyle(root).position === 'static') root.style.position = 'relative'
      svg = root.ownerDocument.createElementNS(SVG_NAMESPACE, 'svg')
      svg.setAttribute('aria-hidden', 'true')
      svg.setAttribute('focusable', 'false')
      svg.setAttribute('preserveAspectRatio', 'none')
      svg.style.position = 'absolute'
      svg.style.pointerEvents = 'none'
      svg.style.overflow = 'visible'
      // A presentation owner may bound its allocated viewport while a resize is
      // pending. Bare DOM consumers retain unconstrained canvas geometry.
      svg.style.maxInlineSize = 'var(--sectile-internal-chart-overlay-max-inline-size, none)'
      root.append(svg)
      this.#svg = svg
    } catch (error) {
      svg?.remove()
      root.style.position = this.#position
      throw error
    }
  }

  public synchronizeViewport(placement: OverlayPlacement): void {
    if (!this.#active) return
    for (const property of ['left', 'top', 'width', 'height'] as const) {
      if (this.#placement?.[property] !== placement[property]) this.#svg.style[property] = `${placement[property]}px`
    }
    this.#placement = placement
  }

  /** Draws what belongs to a projection where the marks and ticks of `frame` are, which may still be on their way. */
  public render(projection: ChartProjection<ID>, state: ChartState<ID>, frame: ChartFrame = projection): void {
    if (!this.#active) return
    const { width, height } = projection.viewport
    if (this.#width !== width || this.#height !== height) {
      this.#svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
      if (this.#width !== width) this.#svg.setAttribute('width', String(width))
      if (this.#height !== height) this.#svg.setAttribute('height', String(height))
      this.#width = width
      this.#height = height
    }
    const { layout, radialGuides } = frame
    if (this.#owners.grid === 'dom') {
      if (!sameGuideLayout(this.#gridLayout, layout, false) || !sameRadialGuideLayout(this.#radialGrid, radialGuides, false)) {
        this.#replaceGroup('grid', this.#buildGuides(projection, frame, 'grid'))
      }
      this.#gridLayout = layout
      this.#radialGrid = radialGuides
    }
    if (this.#owners.axes === 'dom') {
      if (!sameGuideLayout(this.#axesLayout, layout, true) || !sameRadialGuideLayout(this.#radialAxes, radialGuides, true)) {
        this.#replaceGroup('axes', this.#buildGuides(projection, frame, 'axes'))
      }
      this.#axesLayout = layout
      this.#radialAxes = radialGuides
    }
    if (this.#owners.legend === 'dom') {
      const legend = legendItems(projection)
      if ((legend.length > 0 && width !== this.#legendWidth) || !sameTuples(this.#legend, legend)) {
        this.#replaceGroup('legend', legend.length === 0 ? null : buildLegend(this.#root.ownerDocument, legend, width))
        this.#legend = legend
        this.#legendWidth = width
      }
    }
    this.#markerIndex.update(frame)
    const markers = interactionMarks(projection, state, this.#markerIndex)
    if (!sameTuples(this.#markers, markers)) {
      const document = this.#root.ownerDocument
      const next = markers.length === 0 ? null : document.createDocumentFragment()
      if (next !== null) for (const mark of markers) next.append(interactionElement(document, mark))
      this.#replaceGroup('interaction', next)
      this.#markers = markers
    }
  }

  #buildGuides(projection: ChartProjection<ID>, { layout, radialGuides: radial }: ChartFrame, name: 'grid' | 'axes'): DocumentFragment | null {
    if (radial === undefined && layout === undefined) return null
    const document = this.#root.ownerDocument
    const fragment = document.createDocumentFragment()
    if (radial !== undefined) appendRadialGuides(document, fragment, name, radial)
    else if (layout !== undefined) layout.axes.forEach((axis, index) => {
      appendAxis(document, fragment, name, { axis, rest: projection.layout?.axes[index]?.ticks ?? axis.ticks, plot: layout.plot })
    })
    return fragment
  }

  #replaceGroup(name: OverlayGroup, children: DocumentFragment | null): void {
    const group = this.#groups.get(name)
    if (children === null) {
      group?.remove()
      this.#groups.delete(name)
    } else if (group !== undefined) {
      group.replaceChildren(children)
    } else {
      const next = svgGroup(this.#root.ownerDocument, name)
      next.append(children)
      const successor = GROUP_ORDER.slice(GROUP_ORDER.indexOf(name) + 1).find((candidate) => this.#groups.has(candidate))
      this.#svg.insertBefore(next, successor === undefined ? null : this.#groups.get(successor) ?? null)
      this.#groups.set(name, next)
    }
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#svg.remove()
    this.#root.style.position = this.#position
    this.#svg.replaceChildren()
    this.#groups.clear()
    this.#markerIndex.clear()
    this.#gridLayout = undefined
    this.#axesLayout = undefined
    this.#radialGrid = undefined
    this.#radialAxes = undefined
    this.#legend = []
    this.#markers = []
  }
}

type Location = readonly [batch: number, index: number]

class MarkerIndex<ID extends StableID> {
  #projection: ChartFrame | null = null
  #locations: Map<ID, Location[]> | null = null

  /** The frame the locations point into. */
  public get frame(): ChartFrame | null { return this.#projection }

  public update(projection: ChartFrame): void {
    const previous = this.#projection
    if (previous === projection) return
    if (previous?.identities !== projection.identities || previous.batches.length !== projection.batches.length
      || !previous.batches.every((batch, index) => {
        const next = projection.batches[index]
        return batch.identityIndices === next?.identityIndices && batch.representatives === next.representatives
          && (batch.departing === undefined) === (next.departing === undefined)
          && (batch.type !== 'polygon' || (next.type === 'polygon' && batch.hit === next.hit && batch.otherIdentityIndices === next.otherIdentityIndices))
      })) this.#locations = null
    this.#projection = projection
  }

  public get(id: ID): readonly Location[] {
    if (this.#locations === null) {
      const locations = new Map<ID, Location[]>()
      const projection = this.#projection
      projection?.batches.forEach((batch, batchIndex) => {
        // A mark that leaves is no longer a datum a person can point at.
        if (batch.departing !== undefined || (batch.type === 'polygon' && batch.hit === 'radial')) return
        const identities = projection.identities as readonly ID[]
        for (let index = 0; index < batch.identityIndices.length; index += 1) {
          const identity = batch.identityIndices[index] as number
          // A line that slides with its axis keeps points of its past in front, out of step with its representatives.
          const representative = projection.progress === undefined ? batch.representatives?.[index] : undefined
          const datum = representative?.kind === 'datum' ? representative.id as ID : identities[identity]
          if (datum === undefined) continue
          const location: Location = [batchIndex, index]
          const add = (id: ID): void => {
            const prior = locations.get(id)
            if (prior === undefined) locations.set(id, [location])
            else prior.push(location)
          }
          add(datum)
          if (batch.type === 'polygon' && batch.otherIdentityIndices !== undefined) {
            const other = identities[batch.otherIdentityIndices[index] as number]
            if (other !== undefined && other !== datum) add(other)
          }
        }
      })
      this.#locations = locations
    }
    return this.#locations.get(id) ?? []
  }

  public clear(): void {
    this.#projection = null
    this.#locations = null
  }
}

function interactionMarks<ID extends StableID>(
  projection: ChartProjection<ID>,
  state: ChartState<ID>,
  index: MarkerIndex<ID>,
): InteractionMark[] {
  const marks: InteractionMark[] = []
  const selection = state.selection
  if (selection.type === 'axis-interval') {
    const axis = projection.layout?.axes.find((candidate) => candidate.axis.id === selection.axisID)
    if (axis !== undefined && projection.layout !== undefined) {
      const { plot } = projection.layout
      const first = axis.geometryScale.normalize(selection.start)
      const second = axis.geometryScale.normalize(selection.end)
      if (first !== null && second !== null) {
        const start = Math.min(first, second)
        const length = Math.abs(second - first)
        marks.push(axis.axis.orientation === 'x' ? ['region', start, plot.y, length, plot.height]
          : ['region', plot.x, start, plot.width, length])
      }
    }
  } else if (selection.type === 'domain-region') {
    const x = projection.layout?.axes.find((axis) => axis.axis.id === selection.xAxisID)
    const y = projection.layout?.axes.find((axis) => axis.axis.id === selection.yAxisID)
    if (x !== undefined && y !== undefined) {
      const x1 = x.geometryScale.normalize(selection.xStart); const x2 = x.geometryScale.normalize(selection.xEnd)
      const y1 = y.geometryScale.normalize(selection.yStart); const y2 = y.geometryScale.normalize(selection.yEnd)
      if (x1 !== null && x2 !== null && y1 !== null && y2 !== null) marks.push(['region', Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)])
    }
  }
  const selected = selection.type === 'points'
    ? new Set(selection.ids.slice(0, MAXIMUM_INTERACTION_MARKS))
    : new Set<ID>()
  const candidates: Array<readonly [Location, InteractionKind]> = []
  const add = (id: ID, kind: InteractionKind): void => {
    for (const location of index.get(id)) candidates.push([location, kind])
  }
  for (const id of selected) add(id, 'selection')
  if (state.activeDatum !== null && !selected.has(state.activeDatum)) add(state.activeDatum, 'active')
  if (state.cursor !== null && state.cursor !== state.activeDatum && !selected.has(state.cursor)) add(state.cursor, 'cursor')
  candidates.sort(([a], [b]) => a[0] - b[0] || a[1] - b[1])
  const limit = marks.length + MAXIMUM_INTERACTION_MARKS
  const frame: ChartFrame = index.frame ?? projection
  for (const [[batchIndex, primitive], kind] of candidates) {
    const batch = frame.batches[batchIndex] as ChartProjection['batches'][number]
    const colors = batch.colors ?? (frame.progress === undefined ? getChartDataBatch(projection, batch)?.colors : undefined)
    const mark = interactionMarker(batch, primitive, kind, colors)
    if (mark !== null) marks.push(mark)
    if (marks.length >= limit) break
  }
  return marks
}

type InteractionKind = 'active' | 'cursor' | 'selection'
type InteractionMark = readonly ['region', number, number, number, number]
  | readonly ['point', InteractionKind, string, number, number, number?]
  | readonly ['rectangle', InteractionKind, string, number, number, number, number]
  | readonly ['arc', InteractionKind, string, string]

function interactionMarker(
  batch: ChartProjection['batches'][number],
  index: number,
  kind: InteractionKind,
  colors: Uint8Array | undefined,
): InteractionMark | null {
  const color = interactionColor(colors, index)
  if (batch.type === 'point' || batch.type === 'polyline') {
    const x = batch.positions[index * 2] as number, y = batch.positions[index * 2 + 1] as number
    const radius = batch.type === 'point' ? batch.radii?.[index] : undefined
    return radius === undefined ? ['point', kind, color, x, y] : ['point', kind, color, x, y, radius]
  }
  if (batch.type === 'rectangle' || batch.type === 'cell') {
    const values = batch.type === 'rectangle' ? batch.rectangles : batch.cells
    const offset = index * (batch.type === 'rectangle' ? 4 : 5)
    return ['rectangle', kind, color, values[offset] as number, values[offset + 1] as number,
      values[offset + 2] as number, values[offset + 3] as number]
  }
  if (batch.type === 'polygon') {
    const vertex = (at: number): string => {
      const position = (batch.triangles[index * 3 + at] as number) * 2
      return `${batch.positions[position]} ${batch.positions[position + 1]}`
    }
    return ['arc', kind, color, `M ${vertex(0)} L ${vertex(1)} L ${vertex(2)} Z`]
  }
  const path = interactionArcPath(batch.arcs, index)
  return path === null ? null : ['arc', kind, color, path]
}

function interactionElement(document: Document, mark: InteractionMark): SVGElement {
  if (mark[0] === 'region') return interactionRect(document, mark[1], mark[2], mark[3], mark[4], 'selection')
  const [type, kind, color] = mark
  let marker: SVGElement
  if (type === 'point') {
    const circle = document.createElementNS(SVG_NAMESPACE, 'circle')
    circle.setAttribute('cx', String(mark[3]))
    circle.setAttribute('cy', String(mark[4]))
    circle.setAttribute('r', String(mark[5] ?? (kind === 'selection' ? 5.5 : 3.5)))
    marker = circle
  } else if (type === 'rectangle') {
    const rect = document.createElementNS(SVG_NAMESPACE, 'rect')
    rect.setAttribute('x', String(mark[3]))
    rect.setAttribute('y', String(mark[4]))
    rect.setAttribute('width', String(mark[5]))
    rect.setAttribute('height', String(mark[6]))
    marker = rect
  } else {
    const path = document.createElementNS(SVG_NAMESPACE, 'path')
    path.setAttribute('d', mark[3])
    marker = path
  }
  if (type === 'point') {
    marker.setAttribute('fill', color)
    marker.setAttribute('stroke', kind === 'selection' ? 'currentColor' : color)
    marker.setAttribute('stroke-width', kind === 'selection' ? '2.5' : '1')
  } else {
    marker.setAttribute('fill', kind === 'selection' ? 'none' : color)
    if (kind !== 'selection') marker.setAttribute('fill-opacity', kind === 'active' ? '0.16' : '0.1')
    marker.setAttribute('stroke', kind === 'selection' ? 'currentColor' : color)
    marker.setAttribute('stroke-width', kind === 'selection' ? '3' : kind === 'active' ? '2.5' : '2')
    marker.setAttribute('stroke-linejoin', 'round')
  }
  marker.setAttribute('vector-effect', 'non-scaling-stroke')
  marker.setAttribute('data-chart-overlay', `interaction-${kind}`)
  return marker
}

function interactionColor(colors: Uint8Array | undefined, index: number): string {
  if (colors === undefined || colors.length < 4) return 'currentColor'
  const offset = (index + 1) * 4 <= colors.length ? index * 4 : 0
  return `rgba(${colors[offset]}, ${colors[offset + 1]}, ${colors[offset + 2]}, ${(colors[offset + 3] as number) / 255})`
}

function interactionArcPath(arcs: Float32Array, index: number): string | null {
  const offset = index * 6
  const x = arcs[offset] as number
  const y = arcs[offset + 1] as number
  const inner = arcs[offset + 2] as number
  const outer = arcs[offset + 3] as number
  const start = arcs[offset + 4] as number
  const end = arcs[offset + 5] as number
  if (!(outer > 0)) return null
  const sweep = end - start
  const sweepFlag = sweep >= 0 ? 1 : 0
  const reverseSweepFlag = sweepFlag === 1 ? 0 : 1
  const point = (angle: number, radius: number): readonly [number, number] => [
    x + Math.cos(angle) * radius,
    y + Math.sin(angle) * radius,
  ]
  const outerStart = point(start, outer)
  const outerEnd = point(end, outer)
  const full = Math.abs(sweep) >= Math.PI * 2 - 1e-6
  if (full) {
    const middle = start + sweep / 2
    const outerMiddle = point(middle, outer)
    if (inner <= 0) {
      return `M ${outerStart[0]} ${outerStart[1]} A ${outer} ${outer} 0 0 ${sweepFlag} ${outerMiddle[0]} ${outerMiddle[1]} A ${outer} ${outer} 0 0 ${sweepFlag} ${outerEnd[0]} ${outerEnd[1]} Z`
    }
    const innerStart = point(start, inner)
    const innerMiddle = point(middle, inner)
    const innerEnd = point(end, inner)
    return `M ${outerStart[0]} ${outerStart[1]} A ${outer} ${outer} 0 0 ${sweepFlag} ${outerMiddle[0]} ${outerMiddle[1]} A ${outer} ${outer} 0 0 ${sweepFlag} ${outerEnd[0]} ${outerEnd[1]} L ${innerEnd[0]} ${innerEnd[1]} A ${inner} ${inner} 0 0 ${reverseSweepFlag} ${innerMiddle[0]} ${innerMiddle[1]} A ${inner} ${inner} 0 0 ${reverseSweepFlag} ${innerStart[0]} ${innerStart[1]} Z`
  }
  const largeArc = Math.abs(sweep) > Math.PI ? 1 : 0
  if (inner <= 0) {
    return `M ${x} ${y} L ${outerStart[0]} ${outerStart[1]} A ${outer} ${outer} 0 ${largeArc} ${sweepFlag} ${outerEnd[0]} ${outerEnd[1]} Z`
  }
  const innerStart = point(start, inner)
  const innerEnd = point(end, inner)
  return `M ${outerStart[0]} ${outerStart[1]} A ${outer} ${outer} 0 ${largeArc} ${sweepFlag} ${outerEnd[0]} ${outerEnd[1]} L ${innerEnd[0]} ${innerEnd[1]} A ${inner} ${inner} 0 ${largeArc} ${reverseSweepFlag} ${innerStart[0]} ${innerStart[1]} Z`
}

function interactionRect(document: Document, x: number, y: number, width: number, height: number, kind: string): SVGRectElement {
  const rect = document.createElementNS(SVG_NAMESPACE, 'rect')
  rect.setAttribute('x', String(x)); rect.setAttribute('y', String(y))
  rect.setAttribute('width', String(width)); rect.setAttribute('height', String(height))
  rect.setAttribute('fill', 'currentColor'); rect.setAttribute('fill-opacity', '0.08')
  rect.setAttribute('stroke', 'currentColor'); rect.setAttribute('stroke-opacity', '0.45')
  rect.setAttribute('data-chart-overlay', `interaction-${kind}`)
  return rect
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

function sameTuples<T extends readonly unknown[]>(previous: readonly T[], next: readonly T[]): boolean {
  return previous.length === next.length && previous.every((a, index) => {
    const b = next[index]
    return b !== undefined && a.length === b.length && a.every((value, part) => value === b[part])
  })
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

function svgGroup(document: Document, name: string): SVGGElement {
  const group = document.createElementNS(SVG_NAMESPACE, 'g')
  group.setAttribute('data-chart-overlay', name)
  return group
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
