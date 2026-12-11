import type { ChartAxisLayout, ChartPlotLayout, ChartPlotRect } from '@sectile/chart/layout'
import type { ChartController } from '@sectile/chart/controller'
import {
  CHART_ARC_STRIDE,
  CHART_CELL_STRIDE,
  CHART_POINT_STRIDE,
  CHART_RECTANGLE_STRIDE,
  getChartDataBatch,
  type ChartPolylineBatch,
  type ChartProjection,
  type ChartProjectionBatch,
} from '@sectile/chart/projection'
import type { ChartTick } from '@sectile/chart/scale'

export interface ChartPaintTick extends ChartTick {
  readonly opacity?: number
}

type ChartPaintAxis = Omit<ChartAxisLayout, 'ticks'> & { readonly ticks: readonly ChartPaintTick[] }
export type ChartPaintLayout = Omit<ChartPlotLayout, 'axes'> & { readonly axes: readonly ChartPaintAxis[] }
type DatumID = ChartProjection['identities'][number]
type PaintDefinition = NonNullable<ReturnType<ChartController<DatumID>['getDefinition']>>
export type ChartPaintBatch = ChartProjectionBatch & {
  readonly retainedIDs?: ReadonlyMap<number, DatumID> | undefined
  readonly lineData?: Float64Array
  readonly markOpacity?: Float32Array | undefined
  readonly transitionOpacity?: number
  readonly departing?: { readonly key: string; readonly identities: ChartProjection['identities']; readonly definition?: PaintDefinition | undefined; readonly seriesID?: DatumID | undefined } | undefined
}
export type ChartPaintFrame = Omit<ChartProjection, 'layout' | 'batches'> & {
  readonly layout?: ChartPaintLayout
  readonly batches: readonly ChartPaintBatch[]
  readonly definition?: PaintDefinition
  readonly seriesIDs?: readonly DatumID[]
}
const paintOnlyIndex = 0xffffffff

/** Eases updates and each revealed mark: quick at first, then settling gently into place. */
export function easeChartProgress(progress: number) {
  return 1 - (1 - progress) ** 3
}

// Share of an entrance that later marks wait, so marks rise one after another along their axis.
const chartRevealStagger = 0.4

/**
 * The eased reveal of a mark at `offset`, from 0 at the start of its axis to 1 at the end,
 * after `progress` of the entrance time. Leaving runs the same curve backwards.
 */
export function chartRevealProgress(progress: number, offset: number) {
  if (progress >= 1) return 1
  const local = (progress - chartRevealStagger * Math.min(1, Math.max(0, offset))) / (1 - chartRevealStagger)
  return local <= 0 ? 0 : local >= 1 ? 1 : easeChartProgress(local)
}

export function easeInOutChartProgress(progress: number) {
  return progress * progress * (3 - 2 * progress)
}

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress
}

/**
 * Opacity of a mark that joins or leaves a set while the others move. A leaving mark fades
 * during the first part and a joining mark during the last part, so marks passing through
 * their places are never covered by two solid marks at once.
 */
function chartMembershipOpacity(progress: number, joining: boolean) {
  const fade = 0.6
  return joining ? Math.min(1, Math.max(0, (progress - (1 - fade)) / fade)) : Math.max(0, 1 - progress / fade)
}

export function paintDatumID(frame: ChartPaintFrame, batch: ChartPaintBatch, index: number) {
  const identity = batch.identityIndices[index]
  const id = identity === undefined ? undefined : (batch.departing?.identities ?? frame.identities)[identity]
  return id ?? batch.retainedIDs?.get(index)
}

export function paintSeriesID(frame: ChartPaintFrame, batch: ChartPaintBatch) {
  if (batch.departing) return batch.departing.seriesID
  return frame.definition?.layers[batch.layerIndex]?.id ?? frame.layerRevisions?.[batch.layerIndex]?.layerID ?? frame.seriesIDs?.[batch.layerIndex]
}

export function barBaseline(start: number, size: number, zero: number | null | undefined, horizontal: boolean) {
  return Math.min(start + size, Math.max(start, zero ?? (horizontal ? start : start + size)))
}

export function intersectsChartPlot(plot: ChartPlotRect | undefined, x: number, y: number, width: number, height: number) {
  return !plot || (x + width > plot.x && x < plot.x + plot.width && y + height > plot.y && y < plot.y + plot.height)
}


function timeWindowShift(previous: ChartPaintAxis, next: ChartAxisLayout) {
  if (previous.axis.scale !== 'temporal' || next.axis.scale !== 'temporal') return
  const from = previous.descriptor.geometryDomain
  const to = next.descriptor.geometryDomain
  const shift = to.minimum - from.minimum
  if (shift === to.maximum - from.maximum && Math.abs(shift) < from.maximum - from.minimum) return shift
  return undefined
}

function tickTransition(previous: ChartPaintAxis, next: ChartPaintAxis, plot: ChartPlotRect, carryScroll: boolean) {
  const scroll = categoryTravel(previous, next, carryScroll)
  const timeAnchor = timeWindowShift(previous, next) && previous.ticks.find(tick => (tick.opacity ?? 1) === 1)
  const timeOffset = timeAnchor ? timeAnchor.position - (previous.scale.normalize(timeAnchor.value) ?? timeAnchor.position) : 0
  const previousByValue = new Map(previous.ticks.map(tick => [tick.value, tick]))
  const nextValues = new Set(next.ticks.map(tick => tick.value))
  const entering = next.ticks.map(tick => {
    const before = previousByValue.get(tick.value)
    return {
      value: tick.value,
      from: before?.position ?? (scroll
        ? tick.position + scroll
        : (previous.scale.normalize(tick.value) ?? tick.position) + timeOffset),
      to: tick.position,
      opacityFrom: before ? (before.opacity ?? 1) : 0,
      opacityTo: 1,
    }
  })
  const start = next.axis.orientation === 'x' ? plot.x : plot.y
  const end = start + (next.axis.orientation === 'x' ? plot.width : plot.height)
  const exiting = previous.ticks.filter(tick => !nextValues.has(tick.value) && tick.opacity !== 0
    && tick.position >= start - 0.5 && tick.position <= end + 0.5)
    .map(tick => ({
      value: tick.value,
      from: tick.position,
      to: scroll ? tick.position - scroll : next.scale.normalize(tick.value) ?? tick.position,
      opacityFrom: tick.opacity ?? 1,
      opacityTo: 0,
    }))
  const transitions = [...entering, ...exiting]

  return (progress: number): ChartPaintAxis => ({
    ...next,
    ticks: transitions.map(tick => ({
      value: tick.value,
      position: mix(tick.from, tick.to, progress),
      opacity: mix(tick.opacityFrom, tick.opacityTo, progress),
    })).sort((first, second) => first.position - second.position),
  })
}

export function sameChartViewport(first: ChartPaintFrame, second: ChartProjection) {
  return first.viewport.width === second.viewport.width
    && first.viewport.height === second.viewport.height
    && first.viewport.devicePixelRatio === second.viewport.devicePixelRatio
}

export function sameChartAxes(previous: ChartProjection, next: ChartProjection) {
  if (previous.layout === next.layout) return true
  const old = previous.layout?.axes ?? []
  const current = next.layout?.axes ?? []
  if (old.length !== current.length) return false
  return current.every(({ axis }, index) => sameChartAxis(old[index]!.axis, axis))
}

export function sameChartAxis(before: ChartAxisLayout['axis'], axis: ChartAxisLayout['axis']) {
  if (before.id !== axis.id || before.orientation !== axis.orientation
    || before.side !== axis.side || before.scale !== axis.scale || before.ticks !== axis.ticks) return false
  const oldDomain = before.domain
  const domain = axis.domain
  if (oldDomain === domain) return true
  if (oldDomain.kind === 'categorical' && domain.kind === 'categorical') {
    return oldDomain.values.length === domain.values.length
      && domain.values.every((value, index) => value === oldDomain.values[index])
  }
  return oldDomain.kind !== 'categorical' && domain.kind !== 'categorical' && oldDomain.kind === domain.kind
    && oldDomain.minimum === domain.minimum && oldDomain.maximum === domain.maximum
}

export function chartTransitionDurationToken(previous: ChartProjection | undefined, next: ChartProjection) {
  const oldAxes = previous?.layout?.axes
  const axes = next.layout?.axes
  if (axes?.some(({ axis }) => {
    const old = oldAxes?.find(item => item.axis.id === axis.id)?.axis.domain
    const domain = axis.domain
    return old?.kind === 'categorical' && domain.kind === 'categorical'
      && (old.values.length !== domain.values.length || domain.values.some((value, index) => value !== old.values[index]))
  })) return '--opus-chart-category-duration'

  return '--opus-chart-update-duration'
}

function batchGeometry(batch: ChartProjectionBatch) {
  switch (batch.type) {
    case 'point':
    case 'polyline': return { key: 'positions', values: batch.positions, stride: CHART_POINT_STRIDE } as const
    case 'rectangle': return { key: 'rectangles', values: batch.rectangles, stride: CHART_RECTANGLE_STRIDE } as const
    case 'cell': return { key: 'cells', values: batch.cells, stride: CHART_CELL_STRIDE } as const
    case 'arc': return { key: 'arcs', values: batch.arcs, stride: CHART_ARC_STRIDE } as const
  }
  return undefined
}

function blendGeometry(from: Float32Array, to: Float32Array) {
  const output = new Float32Array(to.length)
  return (progress: number) => {
    for (let index = 0; index < to.length; index++) output[index] = mix(from[index]!, to[index]!, progress)
    return output
  }
}

function sameIndices(before: Uint32Array, after: Uint32Array) {
  return before.length === after.length && after.every((value, index) => value === before[index])
}

type BatchPlan = (progress: number) => ChartPaintBatch
type Polygon = Extract<ChartPaintBatch, { type: 'polygon' }>

function compoundMarkTween(previous: ChartPaintFrame, before: ChartPaintBatch | undefined, next: ChartProjection, after: ChartProjectionBatch) {
  if (!before || before.identityIndices.length !== after.identityIndices.length
    || !after.identityIndices.every((id, index) => next.identities[id] === paintDatumID(previous, before, index))) return
  if (after.type === 'polygon' && before.type === 'polygon' && before.positions.length === after.positions.length
    && sameIndices(before.triangles, after.triangles)
    && before.otherIdentityIndices?.length === after.otherIdentityIndices?.length
    && (!after.otherIdentityIndices || after.otherIdentityIndices.every((id, index) => next.identities[id] === previous.identities[before.otherIdentityIndices![index]!]))) {
    const positions = blendGeometry(before.positions, after.positions)
    return (progress: number) => ({ ...after, positions: positions(progress) })
  }
  if (after.type === 'polyline' && after.draw && before.type === 'polyline' && before.draw && before.hit === after.hit
    && before.positions.length === after.positions.length && before.draw.segments.length === after.draw.segments.length
    && sameIndices(before.draw.endpoints, after.draw.endpoints) && sameIndices(before.offsets, after.offsets)) {
    const positions = blendGeometry(before.positions, after.positions)
    const segments = blendGeometry(before.draw.segments, after.draw.segments)
    const draw = after.draw
    return (progress: number) => ({ ...after, positions: positions(progress), draw: { ...draw, segments: segments(progress) } })
  }
  return undefined
}

function batchKey(frame: ChartPaintFrame, batch: ChartPaintBatch) {
  if (batch.departing) return batch.departing.key
  const layer = paintSeriesID(frame, batch)
  return JSON.stringify([layer ?? null, layer === undefined ? batch.layerIndex : null, batch.part ?? 0, batch.type])
}

function fadeBatch(batch: ChartPaintBatch, to: number, departing = batch.departing, curve = (progress: number) => progress): BatchPlan {
  const from = batch.transitionOpacity ?? 1
  // A previous animation may reuse its buffers when the next frame is sampled.
  const stable = batch.markOpacity ? { ...batch, markOpacity: batch.markOpacity.slice() } : batch
  return progress => ({ ...stable, departing, transitionOpacity: mix(from, to, curve(progress)) })
}

/** Fades marks that left a set on the same curve that joining marks mirror. */
const leavingProgress = (progress: number) => 1 - chartMembershipOpacity(progress, false)

// Ribbons and other independent meshes can be repacked when their neighbors
// change. Match each triangle by datum, while validating vertex correspondence.
function polygonMembershipTween(previous: ChartPaintFrame, before: Polygon, next: ChartProjection, after: Polygon) {
  if (before.hit || after.hit || before.otherIdentityIndices || after.otherIdentityIndices || before.knotX || after.knotX) return
  const oldTriangles = new Map<DatumID, number[]>()
  for (const [index] of before.identityIndices.entries()) {
    const id = paintDatumID(previous, before, index)
    if (id === undefined) return
    let triangles = oldTriangles.get(id)
    if (!triangles) oldTriangles.set(id, triangles = [])
    triangles.push(index)
  }

  const triangleCursors = new Map<DatumID, number>()
  const vertexSources = new Map<number, number>()
  const origin = after.positions.slice()
  const opacity = new Float32Array(after.identityIndices.length).fill(1)
  for (const [index, identity] of after.identityIndices.entries()) {
    const id = next.identities[identity]!
    const candidates = oldTriangles.get(id)
    if (!candidates) {
      opacity[index] = 0
      continue
    }
    const cursor = triangleCursors.get(id) ?? 0
    const source = candidates[cursor]
    if (source === undefined) return
    triangleCursors.set(id, cursor + 1)
    opacity[index] = before.markOpacity?.[source] ?? 1
    for (let corner = 0; corner < 3; corner++) {
      const vertex = after.triangles[index * 3 + corner]!
      const oldVertex = before.triangles[source * 3 + corner]!
      const prior = vertexSources.get(vertex)
      if (prior !== undefined && prior !== oldVertex) return
      vertexSources.set(vertex, oldVertex)
      origin[vertex * 2] = before.positions[oldVertex * 2]!
      origin[vertex * 2 + 1] = before.positions[oldVertex * 2 + 1]!
    }
  }

  const exiting: number[] = []
  for (const [id, triangles] of oldTriangles) {
    const count = triangleCursors.get(id)
    if (count === undefined) {
      for (const index of triangles) exiting.push(index)
    } else if (count !== triangles.length) return
  }
  const positions = blendGeometry(origin, after.positions)
  const markOpacity = blendGeometry(opacity, new Float32Array(opacity.length).fill(1))
  const exit: Polygon | undefined = exiting.length ? {
    ...before,
    positions: before.positions.slice(),
    triangles: Uint32Array.from(exiting.flatMap(index => Array.from(before.triangles.subarray(index * 3, index * 3 + 3)))),
    identityIndices: Uint32Array.from(exiting, index => before.identityIndices[index]!),
    markOpacity: before.markOpacity && Float32Array.from(exiting, index => before.markOpacity![index]!),
  } : undefined
  const paint: BatchPlan = progress => ({ ...after, positions: positions(progress), markOpacity: markOpacity(progress) })
  return { paint, exit }
}

function departingMarks(previous: ChartPaintFrame, before: ChartPaintBatch, next: ChartProjection, after: ChartProjectionBatch): ChartPaintBatch | undefined {
  if (before.type === 'polyline' || before.type === 'polygon') return
  const active = new Set(Array.from(after.identityIndices, index => next.identities[index]))
  const indices = Array.from(before.identityIndices.keys()).filter(index => !active.has(paintDatumID(previous, before, index)!))
  if (!indices.length) return
  function select(values: Float32Array, stride: number) {
    const selected = new Float32Array(indices.length * stride)
    indices.forEach((index, row) => selected.set(values.subarray(index * stride, (index + 1) * stride), row * stride))
    return selected
  }
  const colors = before.colors && new Uint8Array(indices.length * 4)
  if (colors && before.colors) {
    const source = before.colors
    indices.forEach((index, row) => colors.set(source.subarray(index * 4, (index + 1) * 4), row * 4))
  }
  const metadata = {
    ...(colors === undefined ? {} : { colors }),
    identityIndices: Uint32Array.from(indices, index => before.identityIndices[index]!),
    markOpacity: before.markOpacity && select(before.markOpacity, 1),
    retainedIDs: before.retainedIDs && new Map(indices.flatMap((index, row) => {
      const id = before.retainedIDs?.get(index)
      return id === undefined ? [] : [[row, id] as const]
    })),
  }
  switch (before.type) {
    case 'point': return { ...before, ...metadata, positions: select(before.positions, CHART_POINT_STRIDE), ...(before.radii === undefined ? {} : { radii: select(before.radii, 1) }) }
    case 'rectangle': return { ...before, ...metadata, rectangles: select(before.rectangles, CHART_RECTANGLE_STRIDE) }
    case 'cell': return { ...before, ...metadata, cells: select(before.cells, CHART_CELL_STRIDE) }
    case 'arc': return { ...before, ...metadata, arcs: select(before.arcs, CHART_ARC_STRIDE) }
  }
}

type Arcs = Extract<ChartPaintBatch, { type: 'arc' }>

/**
 * Closes the share of slices that left a whole: each one narrows to the edge where the slice
 * before it ends after the update, so the remaining slices never leave a gap or overlap it.
 */
function closeArcs(previous: ChartPaintFrame, before: Arcs, next: ChartProjection, after: ChartProjectionBatch, departing: Arcs): BatchPlan {
  const target = after.type === 'arc' ? after.arcs : undefined
  const kept = new Map<DatumID | undefined, number>()
  after.identityIndices.forEach((identity, index) => kept.set(next.identities[identity], index))
  const origin = departing.arcs
  const edges = new Float32Array(departing.identityIndices.length)
  let edge: number | undefined
  let row = 0
  const leading: number[] = []
  // Rows of `departing` follow the order of the slices that left `before`.
  for (let index = 0; index < before.identityIndices.length && row < edges.length; index++) {
    const keptIndex = target ? kept.get(paintDatumID(previous, before, index)) : undefined
    if (keptIndex !== undefined) {
      edge = target![keptIndex * CHART_ARC_STRIDE + 5]!
      // Leading slices with no slice before them close onto the first remaining slice.
      for (const pending of leading.splice(0)) edges[pending] = target![keptIndex * CHART_ARC_STRIDE + 4]!
    } else {
      if (edge === undefined) leading.push(row)
      else edges[row] = edge
      row++
    }
  }
  for (const pending of leading) edges[pending] = origin[pending * CHART_ARC_STRIDE + 4]!
  const arcs = new Float32Array(origin.length)
  const frame = { ...departing, arcs }
  return progress => {
    arcs.set(origin)
    for (let row = 0; row < edges.length; row++) {
      const offset = row * CHART_ARC_STRIDE
      arcs[offset + 4] = mix(origin[offset + 4]!, edges[row]!, progress)
      arcs[offset + 5] = mix(origin[offset + 5]!, edges[row]!, progress)
    }
    return frame
  }
}

function categoryTravel(previous?: ChartPaintAxis, next?: ChartAxisLayout, carryScroll = false) {
  if (!previous || !next) return 0
  const from = previous.axis.domain
  const to = next.axis.domain
  if (from.kind !== 'categorical' || to.kind !== 'categorical' || from.values.length !== to.values.length) return 0

  const first = to.values[0]
  if (first === undefined) return 0
  const offset = from.values.indexOf(first)
  if (offset < (carryScroll ? 0 : 1) || !from.values.slice(offset).every((value, index) => value === to.values[index])) return 0

  const anchor = carryScroll ? previous.ticks.find(tick => (tick.opacity ?? 1) === 1 && to.values.includes(tick.value)) : undefined
  const remaining = anchor ? anchor.position - (previous.scale.normalize(anchor.value) ?? anchor.position) : 0
  return (previous.scale.normalize(first) ?? 0) - (next.scale.normalize(first) ?? 0) + remaining
}

export function chartScrollingAxis(previous: ChartProjection | undefined, next: ChartProjection) {
  return next.layout?.axes.find(after => {
    const before = previous?.layout?.axes.find(({ axis }) => axis.id === after.axis.id)
    return before && (categoryTravel(before, after) || (after.axis.orientation === 'x' && timeWindowShift(before, after)))
  })?.axis
}

function retainLineEdges(
  previous: ChartPaintFrame,
  before: ChartPaintBatch | undefined,
  batch: ChartPolylineBatch,
  data: Float64Array,
  from: Float32Array,
  x: ChartAxisLayout,
  y: ChartAxisLayout,
) {
  if (before?.type !== 'polyline' || before.offsets.length !== 2) return
  const geometry = getChartDataBatch(previous, before)?.geometry
  const beforeData = before?.lineData ?? (geometry?.type === 'polyline' ? geometry.positions : undefined)
  const plot = previous.layout?.plot
  if (!plot || !beforeData?.length) return

  const stride = CHART_POINT_STRIDE
  let first = 0
  let last = beforeData.length
  // Repeated navigation can interrupt a tween. Keep at most one point past each visible edge.
  while (first + stride < last && before.positions[first + stride]! < plot.x) first += stride
  while (last - stride > first && before.positions[last - 2 * stride]! > plot.x + plot.width) last -= stride
  const minimum = data[0]!
  const maximum = data[data.length - stride]!
  if (beforeData[first]! > maximum || beforeData[last - stride]! < minimum) return

  let left = first
  let right = last
  while (beforeData[left]! < minimum) left += stride
  while (beforeData[right - stride]! > maximum) right -= stride
  if (first === left && right === last) return

  const lead = left - first
  const end = lead + data.length
  const positions = new Float32Array(end + last - right)
  const lineData = new Float64Array(positions.length)
  lineData.set(beforeData.subarray(first, left))
  lineData.set(data, lead)
  lineData.set(beforeData.subarray(right, last), end)
  const identityIndices = new Uint32Array(positions.length / stride).fill(paintOnlyIndex)
  identityIndices.set(batch.identityIndices, lead / stride)
  const retainedIDs = new Map<number, DatumID>()
  const starts = new Float32Array(positions.length)
  const ends = new Float32Array(positions.length)
  starts.set(from, lead)
  ends.set(batch.positions, lead)

  // The old edges move with the axis until the plot clip hides them.
  for (let index = 0; index < positions.length; index += stride) {
    if (index >= lead && index < end) continue
    const origin = index < lead ? first + index : right + index - end
    const id = paintDatumID(previous, before, origin / stride)
    if (id !== undefined) retainedIDs.set(index / stride, id)
    starts[index] = before.positions[origin]!
    starts[index + 1] = before.positions[origin + 1]!
    ends[index] = x.geometryScale.normalize(lineData[index]!) ?? starts[index]!
    ends[index + 1] = y.geometryScale.normalize(lineData[index + 1]!) ?? starts[index + 1]!
  }

  const painted = { ...batch, positions, identityIndices, retainedIDs, lineData,
    offsets: Uint32Array.of(0, identityIndices.length) }
  return (progress: number) => {
    for (let index = 0; index < positions.length; index++) positions[index] = mix(starts[index]!, ends[index]!, progress)
    return painted
  }
}

// A categorical window that drops its first categories and appends new ones slides the
// line by one category step. Points that leave keep moving until the plot clip hides them,
// and arriving points come in from beyond the right edge.
function scrollCategoryLine(
  previous: ChartPaintFrame,
  before: ChartPolylineBatch,
  next: ChartProjection,
  batch: ChartPolylineBatch,
  travel: number,
) {
  if (before.offsets.length !== 2 || batch.offsets.length !== 2) return
  const stride = CHART_POINT_STRIDE
  const oldCount = before.identityIndices.length
  const newCount = batch.identityIndices.length
  const firstID = newCount ? next.identities[batch.identityIndices[0]!] : undefined
  let lead = 0
  while (lead < oldCount && paintDatumID(previous, before, lead) !== firstID) lead++
  const kept = oldCount - lead
  if (!lead || !kept || kept > newCount) return
  for (let index = 0; index < kept; index++) {
    if (paintDatumID(previous, before, lead + index) !== next.identities[batch.identityIndices[index]!]) return
  }

  const positions = new Float32Array((lead + newCount) * stride)
  const starts = new Float32Array(positions.length)
  const ends = new Float32Array(positions.length)
  const identityIndices = new Uint32Array(lead + newCount).fill(paintOnlyIndex)
  identityIndices.set(batch.identityIndices, lead)
  const retainedIDs = new Map<number, DatumID>()
  for (let index = 0; index < lead; index++) {
    const id = paintDatumID(previous, before, index)
    if (id !== undefined) retainedIDs.set(index, id)
    const offset = index * stride
    starts.set(before.positions.subarray(offset, offset + stride), offset)
    ends.set(before.positions.subarray(offset, offset + stride), offset)
    ends[offset]! -= travel
  }
  for (let index = 0; index < newCount; index++) {
    const offset = (lead + index) * stride
    const target = index * stride
    ends.set(batch.positions.subarray(target, target + stride), offset)
    if (index < kept) {
      const origin = (lead + index) * stride
      starts.set(before.positions.subarray(origin, origin + stride), offset)
    } else {
      starts.set(batch.positions.subarray(target, target + stride), offset)
      starts[offset]! += travel
    }
  }

  const painted = { ...batch, positions, identityIndices, retainedIDs, offsets: Uint32Array.of(0, identityIndices.length) }
  return (progress: number) => {
    for (let index = 0; index < positions.length; index++) positions[index] = mix(starts[index]!, ends[index]!, progress)
    return painted
  }
}

function unbrokenPath(batch: ChartPolylineBatch) {
  const endpoints = batch.draw?.endpoints
  if (!endpoints || batch.offsets.length !== 2 || endpoints.length !== Math.max(0, batch.identityIndices.length - 1) * 2) return false
  for (let index = 0; index < endpoints.length; index += 2) {
    if (endpoints[index] !== index / 2 || endpoints[index + 1] !== index / 2 + 1) return false
  }
  return true
}

function withoutDraw<Batch extends ChartPaintBatch | ChartProjectionBatch>(batch: Batch): Batch {
  if (batch.type !== 'polyline' || !batch.draw) return batch
  const { draw: _, ...path } = batch
  return path as Batch
}

export function createChartFrameTween(previous: ChartPaintFrame, next: ChartProjection, navigating = false,
  scrollingAxis?: ChartAxisLayout['axis']['id']) {
  if (!sameChartViewport(previous, next) || previous.coordinate !== next.coordinate) return

  const oldAxes = new Map(previous.layout?.axes.map(axis => [axis.axis.id, axis]))
  // A distant reset has no shared window to slide through.
  if (navigating && next.layout?.axes.some(({ axis, descriptor }) => {
    const before = oldAxes.get(axis.id)
    if (axis.orientation !== 'x' || axis.scale === 'categorical' || before?.axis.scale !== axis.scale) return false
    const from = before.descriptor.geometryDomain
    const to = descriptor.geometryDomain
    return from.maximum <= to.minimum || to.maximum <= from.minimum
  })) return

  const layout = next.layout
  const previousPlot = previous.layout?.plot
  const axes = layout?.axes.map(axis => {
    const old = oldAxes.get(axis.axis.id)
    if (old && previousPlot && old.axis.orientation === axis.axis.orientation) {
      return tickTransition(old, axis, previousPlot, axis.axis.id === scrollingAxis)
    }
    return () => axis
  })
  const previousBatches = new Map<string, ChartPaintBatch>()
  const exits = new Map<string, BatchPlan[]>()
  function keepExit(key: string, plan: BatchPlan) {
    const plans = exits.get(key) ?? []
    plans.push(plan)
    // A new target can arrive while both paths from the previous fade are still visible.
    if (plans.length > 2) plans.shift()
    exits.set(key, plans)
  }
  for (const batch of previous.batches) {
    const key = batchKey(previous, batch)
    if (batch.departing) keepExit(key, fadeBatch(batch, 0))
    else previousBatches.set(key, batch)
  }
  const previousBatchCount = previousBatches.size
  function retire(key: string, batch: ChartPaintBatch) {
    if ((batch.transitionOpacity ?? 1) > 0) {
      keepExit(key, fadeBatch(batch, 0, {
        key, identities: previous.identities, definition: previous.definition, seriesID: paintSeriesID(previous, batch),
      }))
    }
  }
  let hasAnimatedMarks = false
  const plans = next.batches.map((source): BatchPlan => {
    const batchID = batchKey(next, source)
    const previousSource = previousBatches.get(batchID)
    previousBatches.delete(batchID)
    // An unbroken segment list draws the same path as its points, so it can move like a plain line.
    const plainPath = source.type === 'polyline' && (!source.draw || unbrokenPath(source))
      && (previousSource?.type !== 'polyline' || !previousSource.draw || unbrokenPath(previousSource))
    const batch = plainPath ? withoutDraw(source) : source
    const previousBatch = plainPath && previousSource ? withoutDraw(previousSource) : previousSource
    const fadeIn = () => fadeBatch({ ...batch, transitionOpacity: 0 }, 1)
    const resumeOpacity = (plan: BatchPlan): BatchPlan => {
      const from = previousBatch?.transitionOpacity
      return from === undefined || from === 1 ? plan : progress => ({ ...plan(progress), transitionOpacity: mix(from, 1, progress) })
    }
    if (batch.type === 'polygon' || (batch.type === 'polyline' && (batch.draw || previousBatch?.type === 'polyline' && previousBatch.draw))) {
      hasAnimatedMarks = true
      const tween = !previousBatch?.markOpacity && compoundMarkTween(previous, previousBatch, next, batch)
      if (tween) return resumeOpacity(tween)
      if (previousBatch?.type === 'polygon' && batch.type === 'polygon') {
        const membership = polygonMembershipTween(previous, previousBatch, next, batch)
        if (membership) {
          if (membership.exit) retire(batchID, membership.exit)
          return resumeOpacity(membership.paint)
        }
      }
      // A changing path can crossfade independently of compatible geometry in other parts.
      if (previousBatch) retire(batchID, previousBatch)
      return fadeIn()
    }
    const geometry = batchGeometry(batch)
    if (!geometry) return () => batch

    const previousGeometry = previousBatch?.type === batch.type ? batchGeometry(previousBatch) : undefined
    const oldPositions = new Map<DatumID, { values: Float32Array; offset: number; index: number }>()
    if (previousBatch && previousGeometry) {
      const { values, stride } = previousGeometry
      for (let offset = 0; offset < values.length; offset += stride) {
        const index = offset / stride
        const id = paintDatumID(previous, previousBatch, index)
        if (id !== undefined) oldPositions.set(id, { values, offset, index })
      }
    }
    const data = getChartDataBatch(next, source)
    const x = layout?.axes.find(({ axis }) => axis.id === data?.xAxisID)
      ?? layout?.axes.find(({ axis }) => axis.orientation === 'x')
    const y = layout?.axes.find(({ axis }) => axis.id === data?.yAxisID)
      ?? layout?.axes.find(({ axis }) => axis.orientation === 'y')
    const bar = batch.type === 'rectangle' && batch.hit !== 'exact'
    const horizontal = batch.type === 'rectangle' && batch.hit ? batch.hit === 'category-y' : y?.axis.scale === 'categorical'
    const categoryAxis = horizontal ? y : x
    const valueAxis = horizontal ? x : y
    const categoricalBars = bar && categoryAxis?.axis.scale === 'categorical'
    const categoryOffset = horizontal ? 1 : 0
    const valueOffset = horizontal ? 0 : 1
    const oldValueAxis = categoricalBars && valueAxis ? oldAxes.get(valueAxis.axis.id) : undefined
    const easeExistingBars = oldValueAxis && valueAxis && sameChartAxis(oldValueAxis.axis, valueAxis.axis)
    const barTravel = categoricalBars && categoryAxis
      ? categoryTravel(oldAxes.get(categoryAxis.axis.id), categoryAxis, categoryAxis.axis.id === scrollingAxis)
      : 0
    const rawCells = batch.type === 'cell' && !batch.reduction
    const scrollX = rawCells && x ? categoryTravel(oldAxes.get(x.axis.id), x, x.axis.id === scrollingAxis) : 0
    const scrollY = rawCells && y ? categoryTravel(oldAxes.get(y.axis.id), y, y.axis.id === scrollingAxis) : 0
    const oldX = x && oldAxes.get(x.axis.id)
    const oldY = y && oldAxes.get(y.axis.id)
    const lineData = data?.geometry.type === 'polyline' ? data.geometry.positions : undefined
    const shift = oldX && x ? timeWindowShift(oldX, x) : undefined
    const movingLineWindow = batch.type === 'polyline' && oldX && x
      && x.axis.scale !== 'categorical' && oldX.axis.scale === x.axis.scale
      && (navigating || (shift !== undefined && (shift !== 0 || previousBatch?.lineData !== undefined)))
    const lineScroll = (batch.type === 'polyline' || batch.type === 'point') && x?.axis.scale === 'categorical'
      && y?.axis.scale !== 'categorical' && previous.generation !== next.generation
      ? categoryTravel(oldX, x, x.axis.id === scrollingAxis) : 0
    if (lineScroll && batch.type === 'polyline' && previousBatch?.type === 'polyline') {
      const tween = scrollCategoryLine(previous, previousBatch, next, batch, lineScroll)
      if (tween) {
        hasAnimatedMarks = true
        return resumeOpacity(tween)
      }
    }
    if (batch.type === 'polyline' && previousBatch?.type === 'polyline' && !movingLineWindow) {
      const oldIDs = previousBatch.identityIndices
      const newIDs = batch.identityIndices
      const prefix = oldIDs.length <= newIDs.length
        && oldIDs.every((_, index) => paintDatumID(previous, previousBatch, index) === next.identities[newIDs[index]!])
      const appending = prefix && oldIDs.length < newIDs.length && batch.offsets.length === 2 && previousBatch.offsets.length === 2
      if (!appending && (!prefix || !sameIndices(previousBatch.offsets, batch.offsets))) {
        // A removed interior mark rewires the line even when surviving points stay put.
        retire(batchID, previousBatch)
        hasAnimatedMarks = true
        return fadeIn()
      }
    }
    const { key, stride, values: target } = geometry
    const from = target.slice()
    const values = target.slice()
    const frame = { ...batch, [key]: values }
    const fadeMarks = batch.type === 'point' || batch.type === 'cell' || (batch.type === 'rectangle' && !bar)
    const radii = batch.type === 'point' && (batch.radii || previousBatch?.type === 'point' && previousBatch.radii)
      ? new Float32Array(batch.identityIndices.length).fill(3.5) : undefined
    const opacity = fadeMarks ? new Float32Array(batch.identityIndices.length).fill(1) : undefined
    let hasFadingMarks = false
    const easedBarOffsets: number[] = []
    // Marks that join keep their own geometry and fade in, so only the marks that stay change shape.
    // A scrolling window carries them in from the edge instead.
    const joining: number[] = []
    const scrollingCells = batch.type === 'cell' && (scrollX !== 0 || scrollY !== 0)
    let anchor: { values: Float32Array; offset: number; index: number } | undefined
    let anchorX: number | undefined
    for (let index = 0; index < target.length; index += stride) {
      const id = next.identities[batch.identityIndices[index / stride]!]
      const known = id !== undefined ? oldPositions.get(id) : undefined
      const item = index / stride
      if (opacity) {
        opacity[item] = known ? previousBatch?.markOpacity?.[known.index] ?? 1 : scrollingCells ? 1 : 0
        if (!known && !scrollingCells) joining.push(item)
        hasFadingMarks ||= opacity[item] !== 1
      }
      if (radii && known && previousBatch?.type === 'point') radii[item] = previousBatch.radii?.[known.index] ?? 3.5
      else if (radii && !known) radii[item] = batch.type === 'point' ? batch.radii?.[item] ?? 3.5 : 3.5
      if (known) {
        hasAnimatedMarks = true
        anchor = known
        anchorX = movingLineWindow && lineData ? oldX.scale.normalize(lineData[index]!) ?? undefined : undefined
        for (let offset = 0; offset < stride; offset++) from[index + offset] = known.values[known.offset + offset]!
        const offset = index + valueOffset
        // A change to the value axis keeps the existing bars in step with its grid.
        if (easeExistingBars && (from[offset] !== target[offset] || from[offset + 2] !== target[offset + 2])) {
          easedBarOffsets.push(offset)
        }
      } else if (lineScroll) {
        // Arriving markers slide in with the line from one category beyond the edge.
        from[index] = target[index]! + lineScroll
        from[index + 1] = target[index + 1]!
      } else if (batch.type === 'polyline' && anchor && !movingLineWindow && previous.generation !== next.generation) {
        from[index] = anchor.values[anchor.offset]!
        from[index + 1] = anchor.values[anchor.offset + 1]!
      } else if (batch.type === 'point' || batch.type === 'polyline') {
        const xValue = movingLineWindow && lineData ? lineData[index] : x?.scale.invert(target[index]!)
        const yValue = movingLineWindow && lineData && y?.axis.scale !== 'categorical'
          ? lineData[index + 1] : y?.scale.invert(target[index + 1]!)
        if (xValue != null) {
          const origin = oldX?.scale.normalize(xValue) ?? target[index]!
          const offset = anchorX !== undefined && anchor ? anchor.values[anchor.offset]! - anchorX : 0
          from[index] = origin + offset
        }
        if (yValue != null) from[index + 1] = oldY?.scale.normalize(yValue) ?? target[index + 1]!
      } else if (bar && barTravel) {
        hasAnimatedMarks = true
        from[index + categoryOffset]! += barTravel
      } else if (batch.type === 'arc') {
        // Slices share one whole, so a joining slice opens its share while the others make room.
        hasAnimatedMarks = true
        // It opens from where the slice before it ended, so the ring stays closed throughout.
        const edge = anchor?.values[anchor.offset + 5] ?? target[index + 4]!
        from[index + 4] = edge
        from[index + 5] = edge
      } else if (bar) {
        hasAnimatedMarks = true
        joining.push(item)
      } else if (batch.type === 'cell') {
        from[index]! += scrollX
        from[index + 1]! += scrollY
      }
    }

    function interpolate(output: Float32Array, progress: number) {
      for (let index = 0; index < target.length; index++) output[index] = mix(from[index]!, target[index]!, progress)
      const sizeProgress = easeInOutChartProgress(progress)
      for (const offset of easedBarOffsets) {
        output[offset] = mix(from[offset]!, target[offset]!, sizeProgress)
        output[offset + 2] = mix(from[offset + 2]!, target[offset + 2]!, sizeProgress)
      }
    }
    function joinOpacity(output: Float32Array, progress: number) {
      const shown = chartMembershipOpacity(progress, true)
      for (const item of joining) output[item] = shown
    }

    if (movingLineWindow && batch.offsets.length === 2 && lineData?.length && y && oldY?.axis.scale === y.axis.scale
      && y.axis.scale !== 'categorical') {
      const tween = retainLineEdges(previous, previousSource, batch, lineData, from, x, y)
      if (tween) return resumeOpacity(tween)
    }

    if (categoricalBars && previous.generation !== next.generation) {
      const previousBars = previousBatch
      if (previousBars?.type === 'rectangle') {
        const active = new Set(Array.from(batch.identityIndices, index => next.identities[index]))
        const departing: { id: DatumID; rectangle: Float32Array }[] = []
        for (let index = 0; index < previousBars.identityIndices.length; index++) {
          const id = paintDatumID(previous, previousBars, index)
          if (id === undefined || active.has(id)) continue
          const origin = index * CHART_RECTANGLE_STRIDE
          const x = previousBars.rectangles[origin]!
          const y = previousBars.rectangles[origin + 1]!
          const width = previousBars.rectangles[origin + 2]!
          const height = previousBars.rectangles[origin + 3]!
          if (width <= 0 || height <= 0 || !intersectsChartPlot(previousPlot, x, y, width, height)) continue
          departing.push({ id, rectangle: previousBars.rectangles.slice(origin, origin + CHART_RECTANGLE_STRIDE) })
        }
        if (departing.length) {
          hasAnimatedMarks = true
          const rectangles = new Float32Array(target.length + departing.length * CHART_RECTANGLE_STRIDE)
          const identityIndices = new Uint32Array(batch.identityIndices.length + departing.length).fill(paintOnlyIndex)
          identityIndices.set(batch.identityIndices)
          // Keep exits in the paint frame so a reversal can resume them from their visible geometry.
          const retainedIDs = new Map(departing.map(({ id }, index) => [batch.identityIndices.length + index, id]))
          // Leaving bars keep their length: a scrolling window carries them out, otherwise they fade.
          const markOpacity = new Float32Array(identityIndices.length).fill(1)
          const painted = { ...batch, rectangles, identityIndices, retainedIDs, markOpacity }
          return resumeOpacity(progress => {
            interpolate(rectangles, progress)
            joinOpacity(markOpacity, progress)
            markOpacity.fill(barTravel ? 1 : chartMembershipOpacity(progress, false), batch.identityIndices.length)
            for (const [index, { rectangle }] of departing.entries()) {
              const offset = target.length + index * CHART_RECTANGLE_STRIDE
              rectangles.set(rectangle, offset)
              rectangles[offset + categoryOffset]! -= barTravel * progress
            }
            return painted
          })
        }
      }
    }
    const previousCell = scrollX || scrollY ? previousBatch : undefined
    if (batch.type === 'cell' && previousCell?.type === 'cell') {
      const nextIds = new Set(Array.from(batch.identityIndices, index => next.identities[index]))
      const exiting: { id: DatumID; origin: number }[] = []
      for (let item = 0; item < previousCell.identityIndices.length; item++) {
        const id = paintDatumID(previous, previousCell, item)
        if (id === undefined || nextIds.has(id)) continue
        const origin = item * CHART_CELL_STRIDE
        const x = previousCell.cells[origin]!
        const y = previousCell.cells[origin + 1]!
        const width = previousCell.cells[origin + 2]!
        const height = previousCell.cells[origin + 3]!
        if (intersectsChartPlot(previousPlot, x, y, width, height)) exiting.push({ id, origin })
      }
      const cells = new Float32Array(target.length + exiting.length * CHART_CELL_STRIDE)
      const identityIndices = new Uint32Array(batch.identityIndices.length + exiting.length).fill(paintOnlyIndex)
      identityIndices.set(batch.identityIndices)
      const retainedIDs = new Map(exiting.map(({ id }, index) => [batch.identityIndices.length + index, id]))
      const painted = { ...batch, cells, identityIndices, retainedIDs }
      hasAnimatedMarks = true
      return resumeOpacity(progress => {
        interpolate(cells, progress)
        for (const [item, { origin }] of exiting.entries()) {
          const offset = target.length + item * CHART_CELL_STRIDE
          cells.set(previousCell.cells.subarray(origin, origin + CHART_CELL_STRIDE), offset)
          cells[offset]! -= scrollX * progress
          cells[offset + 1]! -= scrollY * progress
        }
        return painted
      })
    }
    if (previousBatch && previous.generation !== next.generation) {
      const departing = departingMarks(previous, previousBatch, next, batch)
      if (departing?.type === 'point' && lineScroll) {
        // Leaving markers travel with the scrolled line while they fade.
        const fade = fadeBatch(departing, 0, {
          key: batchID, identities: previous.identities, definition: previous.definition, seriesID: paintSeriesID(previous, departing),
        }, leavingProgress)
        const origin = departing.positions
        const positions = new Float32Array(origin.length)
        keepExit(batchID, progress => {
          positions.set(origin)
          for (let index = 0; index < positions.length; index += CHART_POINT_STRIDE) positions[index]! -= lineScroll * progress
          return { ...fade(progress), positions } as ChartPaintBatch
        })
      } else if (departing?.type === 'arc' && previousBatch.type === 'arc') {
        keepExit(batchID, closeArcs(previous, previousBatch, next, batch, {
          ...departing,
          departing: { key: batchID, identities: previous.identities, definition: previous.definition, seriesID: paintSeriesID(previous, departing) },
        }))
      } else if (departing && (departing.transitionOpacity ?? 1) > 0) {
        keepExit(batchID, fadeBatch(departing, 0, {
          key: batchID, identities: previous.identities, definition: previous.definition, seriesID: paintSeriesID(previous, departing),
        }, leavingProgress))
      }
    }
    if (batch.type === 'polyline' && !previousBatch && batch.identityIndices.length) {
      hasAnimatedMarks = true
      return fadeIn()
    }
    hasAnimatedMarks ||= hasFadingMarks
    const markOpacity = hasFadingMarks && opacity ? blendGeometry(opacity, new Float32Array(opacity.length).fill(1)) : undefined
    const radiusTween = radii && batch.type === 'point'
      ? blendGeometry(radii, batch.radii ?? new Float32Array(radii.length).fill(3.5)) : undefined
    const joined = joining.length && !markOpacity ? new Float32Array(batch.identityIndices.length).fill(1) : undefined
    return resumeOpacity(progress => {
      interpolate(values, progress)
      const alpha = markOpacity?.(progress) ?? joined
      if (alpha) joinOpacity(alpha, progress)
      if (frame.type === 'point' && radiusTween) return { ...frame, radii: radiusTween(progress), markOpacity: alpha }
      if (alpha) return { ...frame, markOpacity: alpha }
      return frame
    })
  })
  for (const [key, batch] of previousBatches) retire(key, batch)
  if (!hasAnimatedMarks && !exits.size && sameChartAxes(previous, next)) return
  const draw = [...Array.from(exits.values()).flat().slice(-2 * Math.max(1, previousBatchCount, plans.length)), ...plans]

  // These are drawing buffers. Neither the source projection nor the controller is changed.
  return (progress: number): ChartPaintFrame => ({
    ...next,
    ...(layout && axes ? { layout: { ...layout, axes: axes.map(frame => frame(progress)) } } : {}),
    batches: draw.map(frame => frame(progress)),
  })
}
