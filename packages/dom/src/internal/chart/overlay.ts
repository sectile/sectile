import type { StableID } from '@sectile/core'
import type { ChartState } from '@sectile/chart/interaction'
import type { ChartFrame } from '@sectile/chart/frame'
import { getChartDataBatch, type ChartProjection } from '@sectile/chart/projection'
import type { DOMChartOverlayOptions } from './chart.contracts.js'
import type { ChartGuides } from './guides.js'
import { sameTuples, SVG_NAMESPACE } from './overlay-svg.js'

const MAXIMUM_INTERACTION_MARKS = 512

interface OverlayPlacement {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

type OverlayGroup = 'grid' | 'axes' | 'legend' | 'interaction'
const GROUP_ORDER: readonly OverlayGroup[] = ['grid', 'axes', 'legend', 'interaction']

/** Draws over the canvas: what a person points at or has selected and, with `Guides`, the axes, the grid and the legend. */
export class ChartOverlay<ID extends StableID> {
  readonly #root: HTMLElement
  readonly #svg: SVGSVGElement
  readonly #position: string
  readonly #guides: ChartGuides | null
  readonly #groups = new Map<OverlayGroup, SVGGElement>()
  readonly #markerIndex = new MarkerIndex<ID>()
  #placement: OverlayPlacement | undefined
  #width = 0
  #height = 0
  #markers: readonly InteractionMark[] = []
  #active = true

  public constructor(root: HTMLElement, owners: Required<DOMChartOverlayOptions>, Guides: typeof ChartGuides | null) {
    this.#root = root
    this.#position = root.style.position
    this.#guides = Guides === null ? null : new Guides(root.ownerDocument, owners, (name, children) => { this.#replaceGroup(name, children) })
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
    this.#guides?.render(projection, frame)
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

  #replaceGroup(name: OverlayGroup, children: DocumentFragment | null): void {
    const group = this.#groups.get(name)
    if (children === null) {
      group?.remove()
      this.#groups.delete(name)
    } else if (group !== undefined) {
      group.replaceChildren(children)
    } else {
      const next = this.#root.ownerDocument.createElementNS(SVG_NAMESPACE, 'g')
      next.setAttribute('data-chart-overlay', name)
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
    this.#guides?.clear()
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
