import type { ChartPlotRect } from '../layout/layout.contracts.js'
import {
  CHART_ARC_STRIDE,
  CHART_CELL_STRIDE,
  CHART_POINT_STRIDE,
  CHART_RECTANGLE_STRIDE,
  type ChartPolylineBatch,
  type ChartProjection,
  type ChartProjectionBatch,
} from '../projection/project.js'
import { stillAxis, type AxisMaps } from './axis-tween.js'
import {
  DRAWN_ONLY_INDEX,
  getChartFrameDatumID,
  getChartFrameValueRange,
  retainMark,
  type ChartFrame,
  type ChartFrameBatch,
  type ChartFrameDeparture,
  type ChartFrameRetainedMark,
} from './chart-frame.js'
import { mix } from './easing.js'
import type { StableID } from '@sectile/core'

/** One batch at a moment of the motion. It may return the same object, with its arrays written again. */
export type BatchTween = (progress: number) => ChartFrameBatch
export type BatchOf<Type extends ChartFrameBatch['type']> = Extract<ChartFrameBatch, { type: Type }>

/** Pixels within which two points of a line are at one place, which their packed numbers round. */
const LINE_TOLERANCE = 0.01

export function batchGeometry(batch: ChartProjectionBatch): { readonly key: string; readonly values: Float32Array; readonly stride: number } | undefined {
  switch (batch.type) {
    case 'point':
    case 'polyline': return { key: 'positions', values: batch.positions, stride: CHART_POINT_STRIDE }
    case 'rectangle': return { key: 'rectangles', values: batch.rectangles, stride: CHART_RECTANGLE_STRIDE }
    case 'cell': return { key: 'cells', values: batch.cells, stride: CHART_CELL_STRIDE }
    case 'arc': return { key: 'arcs', values: batch.arcs, stride: CHART_ARC_STRIDE }
    case 'polygon': return undefined
  }
}

/** Mixes two arrays of one length into a buffer that every call writes again. */
export function blendValues(from: Float32Array, to: Float32Array): (progress: number) => Float32Array {
  const output = new Float32Array(to.length)
  return (progress) => {
    for (let index = 0; index < to.length; index += 1) output[index] = mix(from[index]!, to[index]!, progress)
    return output
  }
}

export function sameNumbers<Numbers extends Uint8Array | Uint32Array | Float32Array>(before: Numbers, after: Numbers): boolean {
  if (before.length !== after.length) return false
  for (let index = 0; index < after.length; index += 1) if (before[index] !== after[index]) return false
  return true
}

export function fadeBatch(batch: ChartFrameBatch, to: number, departing: ChartFrameDeparture | undefined = batch.departing): BatchTween {
  const from = batch.batchOpacity ?? 1
  // A previous motion may reuse its buffers when the next frame is sampled.
  const stable = batch.markOpacity ? { ...batch, markOpacity: batch.markOpacity.slice() } : batch
  return (progress) => ({ ...stable, departing, batchOpacity: mix(from, to, progress) })
}

/**
 * Takes the marks of a batch along with their axes. A line, an area and a share of a whole are drawn between
 * several places, so they stay where they are.
 */
export function carryBatch(tween: BatchTween, batch: ChartFrameBatch, axes: AxisMaps): BatchTween {
  if (axes.x === stillAxis && axes.y === stillAxis) return tween
  const { x, y } = axes
  const points = (values: Float32Array): (progress: number) => Float32Array =>
    blendValues(values, values.map((value, index) => index % 2 ? y.at(value) : x.at(value)))
  const areas = (values: Float32Array, stride: number): (progress: number) => Float32Array => {
    const target = values.slice()
    for (let offset = 0; offset < values.length; offset += stride) {
      const [left, width] = x.span(values[offset]!, values[offset + 2]!, batch.type === 'cell')
      const [top, height] = y.span(values[offset + 1]!, values[offset + 3]!, batch.type === 'cell')
      target.set([left, top, width, height], offset)
    }
    return blendValues(values, target)
  }
  // Both ends of a stroke belong to one mark, whose body keeps its size.
  const strokes = (values: Float32Array): (progress: number) => Float32Array => {
    const target = values.slice()
    for (let offset = 0; offset < values.length; offset += 4) {
      const [left, width] = x.span(values[offset]!, values[offset + 2]! - values[offset]!)
      const [top, height] = y.span(values[offset + 1]!, values[offset + 3]! - values[offset + 1]!)
      target.set([left, top, left + width, top + height], offset)
    }
    return blendValues(values, target)
  }
  if (batch.type === 'point') {
    const positions = points(batch.positions)
    return (progress) => ({ ...tween(progress), positions: positions(progress) } as ChartFrameBatch)
  }
  if (batch.type === 'rectangle') {
    const rectangles = areas(batch.rectangles, CHART_RECTANGLE_STRIDE)
    return (progress) => ({ ...tween(progress), rectangles: rectangles(progress) } as ChartFrameBatch)
  }
  if (batch.type === 'cell' && !batch.reduction) {
    const cells = areas(batch.cells, CHART_CELL_STRIDE)
    return (progress) => ({ ...tween(progress), cells: cells(progress) } as ChartFrameBatch)
  }
  if (batch.type === 'polyline' && batch.draw?.roles) {
    const { draw } = batch
    const positions = points(batch.positions)
    const segments = strokes(draw.segments)
    return (progress) => ({ ...tween(progress), positions: positions(progress), draw: { ...draw, segments: segments(progress) } } as ChartFrameBatch)
  }
  return tween
}

/**
 * The end a bar grows from and shrinks to. Where its data does not tell whether it rises, that is the zero of its
 * axis held inside the bar, or without one its left edge or its bottom.
 */
export function barStart(edge: number, size: number, { rises, zero, horizontal }: {
  readonly rises: boolean | undefined
  readonly zero: number | null | undefined
  readonly horizontal: boolean
}): number {
  if (rises !== undefined) return rises === horizontal ? edge : edge + size
  return Math.min(edge + size, Math.max(edge, zero ?? (horizontal ? edge : edge + size)))
}

/** Gives a mark the color that another one has. A batch that lacks the row draws all its marks in one color. */
export function copyColor(target: Uint8Array, row: number, source: Uint8Array, origin: number): void {
  const offset = (origin + 1) * 4 <= source.length ? origin * 4 : 0
  if ((row + 1) * 4 <= target.length) target.set(source.subarray(offset, offset + 4), row * 4)
}

/** The colors of a batch that also draws marks of the frame before it, each at its own row. */
export function carryColors(
  own: Uint8Array | undefined,
  before: ChartProjectionBatch,
  rows: { readonly count: number; readonly first: number; readonly carried: Iterable<readonly [row: number, origin: number]> },
): Uint8Array | undefined {
  if (own === undefined) return undefined
  const colors = new Uint8Array(rows.count * 4)
  colors.set(own, rows.first * 4)
  for (const [row, origin] of rows.carried) copyColor(colors, row, before.colors ?? own, before.colors ? origin : 0)
  return colors
}

/**
 * Mixes two lists of colors of one length, or undefined where they are the same. Renderers know what they have
 * uploaded by its array, and most colors rest, so the ones that change get an array of their own in each frame.
 */
export function blendColors(from: Uint8Array | undefined, to: Uint8Array | undefined): ((progress: number) => Uint8Array) | undefined {
  if (!from || !to || from.length !== to.length || sameNumbers(from, to)) return undefined
  return (progress) => {
    if (progress === 1) return to
    const colors = new Uint8ClampedArray(to.length)
    for (let index = 0; index < to.length; index += 1) colors[index] = mix(from[index]!, to[index]!, progress)
    return new Uint8Array(colors.buffer)
  }
}

/** Moves the colors of a batch along with the rest of it. */
export function recolor(tween: BatchTween, from: Uint8Array | undefined, to: Uint8Array | undefined): BatchTween {
  const colors = blendColors(from, to)
  return colors ? (progress) => ({ ...tween(progress), colors: colors(progress) }) : tween
}

/** Moves the values between which cells have their colors from those on screen to those of the next projection. */
export function rescaleCells(tween: BatchTween, before: ChartFrameBatch | undefined, after: BatchOf<'cell'>): BatchTween {
  const to = getChartFrameValueRange(after)
  const from = before?.type === 'cell' && before.cells.length ? getChartFrameValueRange(before) : to
  return (progress) => ({ ...tween(progress), valueRange: [mix(from[0], to[0], progress), mix(from[1], to[1], progress)] })
}

/** Moves a polygon or a drawn path whose parts all stay, vertex by vertex. */
export function tweenCompoundMarks(
  previous: ChartFrame, before: ChartFrameBatch | undefined, next: ChartProjection, after: ChartProjectionBatch,
): BatchTween | undefined {
  if (!before || before.identityIndices.length !== after.identityIndices.length
    || !after.identityIndices.every((id, index) => next.identities[id] === getChartFrameDatumID(previous, before, index))) return undefined
  if (after.type === 'polygon' && before.type === 'polygon' && before.positions.length === after.positions.length
    && sameNumbers(before.triangles, after.triangles)
    && before.otherIdentityIndices?.length === after.otherIdentityIndices?.length
    && (!after.otherIdentityIndices || after.otherIdentityIndices.every((id, index) => next.identities[id] === previous.identities[before.otherIdentityIndices![index]!]))) {
    const positions = blendValues(before.positions, after.positions)
    return recolor((progress) => ({ ...after, positions: positions(progress) }), before.colors, after.colors)
  }
  if (after.type === 'polyline' && after.draw && before.type === 'polyline' && before.draw && before.hit === after.hit
    && before.positions.length === after.positions.length && before.draw.segments.length === after.draw.segments.length
    && sameNumbers(before.draw.endpoints, after.draw.endpoints) && sameNumbers(before.offsets, after.offsets)) {
    const positions = blendValues(before.positions, after.positions)
    const segments = blendValues(before.draw.segments, after.draw.segments)
    const draw = after.draw
    const colors = blendColors(before.draw.colors, draw.colors)
    return recolor((progress) => ({ ...after, positions: positions(progress),
      draw: { ...draw, segments: segments(progress), ...(colors ? { colors: colors(progress) } : {}) } }), before.colors, after.colors)
  }
  return undefined
}

/**
 * Moves the triangles that stay and fades the others. Ribbons and other independent meshes can be repacked when
 * their neighbors change, so each triangle is matched by its datum and by the correspondence of its vertices.
 */
export function tweenPolygonMembership(
  previous: ChartFrame, before: BatchOf<'polygon'>, next: ChartProjection, after: BatchOf<'polygon'>,
): { readonly draw: BatchTween; readonly exit: BatchOf<'polygon'> | undefined } | undefined {
  if (before.hit || after.hit || before.otherIdentityIndices || after.otherIdentityIndices || before.knotX || after.knotX) return undefined
  const oldTriangles = new Map<StableID, number[]>()
  for (const [index] of before.identityIndices.entries()) {
    const id = getChartFrameDatumID(previous, before, index)
    if (id === undefined) return undefined
    let triangles = oldTriangles.get(id)
    if (!triangles) oldTriangles.set(id, triangles = [])
    triangles.push(index)
  }

  const triangleCursors = new Map<StableID, number>()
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
    if (source === undefined) return undefined
    triangleCursors.set(id, cursor + 1)
    opacity[index] = before.markOpacity?.[source] ?? 1
    for (let corner = 0; corner < 3; corner += 1) {
      const vertex = after.triangles[index * 3 + corner]!
      const oldVertex = before.triangles[source * 3 + corner]!
      const prior = vertexSources.get(vertex)
      if (prior !== undefined && prior !== oldVertex) return undefined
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
    } else if (count !== triangles.length) return undefined
  }
  const positions = blendValues(origin, after.positions)
  const markOpacity = blendValues(opacity, new Float32Array(opacity.length).fill(1))
  const exit: BatchOf<'polygon'> | undefined = exiting.length ? {
    ...before,
    positions: before.positions.slice(),
    triangles: Uint32Array.from(exiting.flatMap((index) => Array.from(before.triangles.subarray(index * 3, index * 3 + 3)))),
    identityIndices: Uint32Array.from(exiting, (index) => before.identityIndices[index]!),
    markOpacity: before.markOpacity && Float32Array.from(exiting, (index) => before.markOpacity![index]!),
  } : undefined
  return { draw: recolor((progress) => ({ ...after, positions: positions(progress), markOpacity: markOpacity(progress) }), before.colors, after.colors), exit }
}

/** What is known of some marks of a batch, under the rows they have in a batch of their own. */
export function pickEntries<Value>(entries: ReadonlyMap<number, Value> | undefined, rows: readonly number[]): ReadonlyMap<number, Value> | undefined {
  return entries && new Map(rows.flatMap((origin, row) => entries.has(origin) ? [[row, entries.get(origin)!] as const] : []))
}

/** The marks of a batch that have no successor, as a batch of their own. */
export function departingMarks(previous: ChartFrame, before: ChartFrameBatch, next: ChartProjection, after: ChartProjectionBatch): ChartFrameBatch | undefined {
  if (before.type === 'polyline' || before.type === 'polygon') return undefined
  const active = new Set(Array.from(after.identityIndices, (index) => next.identities[index]))
  const indices = Array.from(before.identityIndices.keys()).filter((index) => !active.has(getChartFrameDatumID(previous, before, index)!))
  if (!indices.length) return undefined
  function select(values: Float32Array, stride: number): Float32Array {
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
    identityIndices: Uint32Array.from(indices, (index) => before.identityIndices[index]!),
    markOpacity: before.markOpacity && select(before.markOpacity, 1),
    retained: pickEntries(before.retained, indices),
    turning: pickEntries(before.turning, indices),
  }
  switch (before.type) {
    case 'point': return { ...before, ...metadata, positions: select(before.positions, CHART_POINT_STRIDE), ...(before.radii === undefined ? {} : { radii: select(before.radii, 1) }) }
    case 'rectangle': return { ...before, ...metadata, rectangles: select(before.rectangles, CHART_RECTANGLE_STRIDE),
      ...(before.holders === undefined ? {} : { holders: Uint32Array.from(indices, (index) => before.holders![index]!) }) }
    // Cells keep their colors, which they have among all cells of their batch.
    case 'cell': return { ...before, ...metadata, cells: select(before.cells, CHART_CELL_STRIDE), valueRange: getChartFrameValueRange(before) }
    case 'arc': return { ...before, ...metadata, arcs: select(before.arcs, CHART_ARC_STRIDE) }
  }
}

/** Whether a line shows each datum between its ends. One with more data than room shows some of them, and others in each window. */
function showsEachDatum({ identityIndices }: ChartPolylineBatch): boolean {
  let first = Number.POSITIVE_INFINITY
  let last = -1
  let count = 0
  for (const identity of identityIndices) {
    if (identity === DRAWN_ONLY_INDEX) continue
    first = Math.min(first, identity)
    last = Math.max(last, identity)
    count += 1
  }
  return last - first + 1 === count
}

/**
 * Slides a line with its axis. Points that leave its window go on beyond the plot, and points that join come in from
 * where they were on the axis before. Undefined where the windows share no point, and where a point between the others
 * joins or leaves, because the line then takes another way.
 */
export function slideLine(
  previous: ChartFrame, before: BatchOf<'polyline'>, next: ChartProjection, batch: ChartPolylineBatch,
  { enter, leave }: { readonly enter: AxisMaps; readonly leave: AxisMaps },
): BatchTween | undefined {
  const plot = previous.layout?.plot
  if (!plot || before.offsets.length !== 2 || batch.offsets.length !== 2) return undefined
  const stride = CHART_POINT_STRIDE
  const count = batch.identityIndices.length
  const from = (index: number): number => before.positions[index * stride]!
  // A slide that is interrupted again and again keeps one point past each visible edge.
  let first = 0
  let last = before.identityIndices.length
  while (first + 1 < last && from(first + 1) < plot.x) first += 1
  while (last - 1 > first && from(last - 2) > plot.x + plot.width) last -= 1
  // Both windows overlap where the points of the one before arrive between the ends of the new line.
  let left = first
  let right = last
  while (left < last && leave.x.at(from(left)) < batch.positions[0]! - LINE_TOLERANCE) left += 1
  while (right > left && leave.x.at(from(right - 1)) > batch.positions[(count - 1) * stride]! + LINE_TOLERANCE) right -= 1

  const kept = new Map<StableID | undefined, number>()
  for (let index = left; index < right; index += 1) kept.set(getChartFrameDatumID(previous, before, index), index)
  const origins = Array.from(batch.identityIndices, (identity) => kept.get(next.identities[identity]!))
  const known = origins.filter((origin) => origin !== undefined)
  if (!known.length) return undefined
  const joinsBefore = origins.indexOf(known[0])
  const joinsAfter = count - joinsBefore - known.length
  // Where a side of the line loses points, one that joins there lies between them and the others.
  const sameWay = known.length === right - left && known.every((origin, index) => origin === left + index && origins[joinsBefore + index] === origin)
    && (!joinsBefore || left === first) && (!joinsAfter || right === last)
  if (!sameWay && showsEachDatum(before) && showsEachDatum(batch)) return undefined

  const lead = left - first
  const rows = { count: lead + count + last - right, first: lead, carried: [] as Array<readonly [row: number, origin: number]> }
  const starts = new Float32Array(rows.count * stride)
  const ends = new Float32Array(starts.length)
  const identityIndices = new Uint32Array(rows.count).fill(DRAWN_ONLY_INDEX)
  identityIndices.set(batch.identityIndices, lead)
  ends.set(batch.positions, lead * stride)
  const retained = new Map<number, ChartFrameRetainedMark>()
  for (let row = 0; row < rows.count; row += 1) {
    const offset = row * stride
    const joined = row >= lead && row < lead + count
    const origin = joined ? origins[row - lead] : row < lead ? first + row : right + row - lead - count
    if (origin === undefined) {
      starts[offset] = enter.x.at(ends[offset]!)
      starts[offset + 1] = enter.y.at(ends[offset + 1]!)
      continue
    }
    starts.set(before.positions.subarray(origin * stride, (origin + 1) * stride), offset)
    if (joined) continue
    ends[offset] = leave.x.at(starts[offset]!)
    ends[offset + 1] = leave.y.at(starts[offset + 1]!)
    const mark = retainMark(previous, before, origin)
    if (mark) retained.set(row, mark)
    rows.carried.push([row, origin])
  }

  const colors = carryColors(batch.colors, before, rows)
  const priorColors = colors?.slice()
  if (priorColors && before.colors) for (const [index, origin] of origins.entries()) if (origin !== undefined) copyColor(priorColors, lead + index, before.colors, origin)
  const positions = blendValues(starts, ends)
  const drawn = { ...batch, ...(colors ? { colors } : {}), identityIndices, retained, offsets: Uint32Array.of(0, rows.count) }
  return recolor((progress) => ({ ...drawn, positions: positions(progress) }), priorColors, colors)
}

/** Where a line begins and where it ends across the plot. */
function lineEnds({ positions }: ChartPolylineBatch, plot: ChartPlotRect): readonly [first: number, last: number] {
  const within = (x: number): number => Math.min(plot.x + plot.width, Math.max(plot.x, x))
  return [within(positions[0]!), within(positions[positions.length - CHART_POINT_STRIDE]!)]
}

/** Lays the points of a path that lie beyond `end` on the place where the path crosses it, from its first or its last point on. */
function endPath(positions: Float32Array, end: number, from: 'first' | 'last'): void {
  const last = positions.length - CHART_POINT_STRIDE
  const [start, step] = from === 'first' ? [0, CHART_POINT_STRIDE] : [last, -CHART_POINT_STRIDE]
  const beyond = (index: number): boolean => from === 'first' ? positions[index]! <= end : positions[index]! >= end
  let next = start
  while (next >= 0 && next <= last && beyond(next)) next += step
  if (next === start || next < 0 || next > last) return
  const edge = next - step
  const share = (end - positions[edge]!) / (positions[next]! - positions[edge]!)
  const y = mix(positions[edge + 1]!, positions[next + 1]!, share)
  for (let index = start; index !== next; index += step) {
    positions[index] = end
    positions[index + 1] = y
  }
}

/**
 * Ends a line on its way between the place where it ended before and the place where it ends at rest. The points that
 * its axis carries in or out lie beyond, and the path up to them would show only while the line moves.
 */
export function holdLineEnds(
  tween: BatchTween, before: { readonly batch: ChartPolylineBatch; readonly plot: ChartPlotRect }, after: { readonly batch: ChartPolylineBatch; readonly plot: ChartPlotRect },
): BatchTween {
  if (!before.batch.positions.length || !after.batch.positions.length) return tween
  const starts = lineEnds(before.batch, before.plot)
  const ends = lineEnds(after.batch, after.plot)
  const own = [lineEnds(tween(0) as ChartPolylineBatch, before.plot), lineEnds(tween(1) as ChartPolylineBatch, after.plot)] as const
  const held = ([0, 1] as const).filter((end) => Math.abs(own[0][end] - starts[end]) > LINE_TOLERANCE || Math.abs(own[1][end] - ends[end]) > LINE_TOLERANCE)
  if (!held.length) return tween
  let positions: Float32Array | undefined
  return (progress) => {
    const batch = tween(progress) as BatchOf<'polyline'>
    positions ??= new Float32Array(batch.positions.length)
    positions.set(batch.positions)
    for (const end of held) endPath(positions, mix(starts[end], ends[end], progress), end === 0 ? 'first' : 'last')
    return { ...batch, positions, linePositions: batch.positions }
  }
}

/** A line with its points where their axes have them, also where it ends before them. */
export function wholeLine<Batch extends ChartFrameBatch>(batch: Batch): Batch {
  return batch.type === 'polyline' && batch.linePositions ? { ...batch, positions: batch.linePositions } : batch
}

/** Whether the drawn segments of a line follow its points without a gap or a step. */
export function unbrokenPath(batch: ChartPolylineBatch): boolean {
  const endpoints = batch.draw?.endpoints
  if (!endpoints || batch.offsets.length !== 2 || endpoints.length !== Math.max(0, batch.identityIndices.length - 1) * 2) return false
  for (let index = 0; index < endpoints.length; index += 2) {
    if (endpoints[index] !== index / 2 || endpoints[index + 1] !== index / 2 + 1) return false
  }
  return true
}

export function withoutDraw<Batch extends ChartProjectionBatch>(batch: Batch): Batch {
  if (batch.type !== 'polyline' || !batch.draw) return batch
  const { draw: _, ...path } = batch
  return path as Batch
}
