import type { ChartAxisLayout } from '../layout/layout.contracts.js'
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
    case 'rectangle': return { ...before, ...metadata, rectangles: select(before.rectangles, CHART_RECTANGLE_STRIDE) }
    case 'cell': return { ...before, ...metadata, cells: select(before.cells, CHART_CELL_STRIDE) }
    case 'arc': return { ...before, ...metadata, arcs: select(before.arcs, CHART_ARC_STRIDE) }
  }
}

/**
 * Closes the share of slices that left a whole: each one narrows to the edge where the slice
 * before it ends after the update, so the remaining slices never leave a gap or overlap it.
 */
export function closeArcs(
  previous: ChartFrame, before: BatchOf<'arc'>, next: ChartProjection, after: ChartProjectionBatch, departing: BatchOf<'arc'>,
): BatchTween {
  const target = after.type === 'arc' ? after.arcs : undefined
  const kept = new Map<StableID | undefined, number>()
  after.identityIndices.forEach((identity, index) => kept.set(next.identities[identity], index))
  const origin = departing.arcs
  const edges = new Float32Array(departing.identityIndices.length)
  let edge: number | undefined
  let row = 0
  const leading: number[] = []
  // Rows of `departing` follow the order of the slices that left `before`.
  for (let index = 0; index < before.identityIndices.length && row < edges.length; index += 1) {
    const keptIndex = target ? kept.get(getChartFrameDatumID(previous, before, index)) : undefined
    if (keptIndex !== undefined) {
      edge = target![keptIndex * CHART_ARC_STRIDE + 5]!
      // Leading slices with no slice before them close onto the first remaining slice.
      for (const pending of leading.splice(0)) edges[pending] = target![keptIndex * CHART_ARC_STRIDE + 4]!
    } else {
      if (edge === undefined) leading.push(row)
      else edges[row] = edge
      row += 1
    }
  }
  for (const pending of leading) edges[pending] = origin[pending * CHART_ARC_STRIDE + 4]!
  const arcs = new Float32Array(origin.length)
  const frame = { ...departing, arcs }
  return (progress) => {
    arcs.set(origin)
    for (let slice = 0; slice < edges.length; slice += 1) {
      const offset = slice * CHART_ARC_STRIDE
      arcs[offset + 4] = mix(origin[offset + 4]!, edges[slice]!, progress)
      arcs[offset + 5] = mix(origin[offset + 5]!, edges[slice]!, progress)
    }
    return frame
  }
}

/** Slides a line with its axis and keeps the points that leave the window until the plot no longer shows them. */
export function slideLineWindow(
  previous: ChartFrame,
  before: ChartFrameBatch | undefined,
  line: { readonly batch: ChartPolylineBatch; readonly data: Float64Array; readonly from: Float32Array; readonly colors: Uint8Array | undefined },
  axes: { readonly x: ChartAxisLayout; readonly y: ChartAxisLayout },
): BatchTween | undefined {
  if (before?.type !== 'polyline' || before.offsets.length !== 2) return undefined
  const { batch, data, from } = line
  const { x, y } = axes
  // Batches that leave shift the slots of a frame on its way, so the layer names the data.
  const geometry = previous.dataBatches?.find((data) => data.type === 'polyline'
    && data.layerIndex === before.layerIndex && (data.part ?? 0) === (before.part ?? 0))?.geometry
  const beforeData = before.lineData ?? (geometry?.type === 'polyline' ? geometry.positions : undefined)
  const plot = previous.layout?.plot
  if (!plot || !beforeData?.length) return undefined

  const stride = CHART_POINT_STRIDE
  let first = 0
  let last = beforeData.length
  // Repeated navigation can interrupt a slide. Keep at most one point past each visible edge.
  while (first + stride < last && before.positions[first + stride]! < plot.x) first += stride
  while (last - stride > first && before.positions[last - 2 * stride]! > plot.x + plot.width) last -= stride
  const minimum = data[0]!
  const maximum = data[data.length - stride]!
  if (beforeData[first]! > maximum || beforeData[last - stride]! < minimum) return undefined

  let left = first
  let right = last
  while (beforeData[left]! < minimum) left += stride
  while (beforeData[right - stride]! > maximum) right -= stride
  if (first === left && right === last) return undefined

  const lead = left - first
  const end = lead + data.length
  const positions = new Float32Array(end + last - right)
  const lineData = new Float64Array(positions.length)
  lineData.set(beforeData.subarray(first, left))
  lineData.set(data, lead)
  lineData.set(beforeData.subarray(right, last), end)
  const identityIndices = new Uint32Array(positions.length / stride).fill(DRAWN_ONLY_INDEX)
  identityIndices.set(batch.identityIndices, lead / stride)
  const retained = new Map<number, ChartFrameRetainedMark>()
  const carried: Array<readonly [number, number]> = []
  const starts = new Float32Array(positions.length)
  const ends = new Float32Array(positions.length)
  starts.set(from, lead)
  ends.set(batch.positions, lead)

  // The old edges move with the axis until the plot clip hides them.
  for (let index = 0; index < positions.length; index += stride) {
    if (index >= lead && index < end) continue
    const origin = index < lead ? first + index : right + index - end
    const mark = retainMark(previous, before, origin / stride)
    if (mark) retained.set(index / stride, mark)
    carried.push([index / stride, origin / stride])
    starts[index] = before.positions[origin]!
    starts[index + 1] = before.positions[origin + 1]!
    ends[index] = x.geometryScale.normalize(lineData[index]!) ?? starts[index]!
    ends[index + 1] = y.geometryScale.normalize(lineData[index + 1]!) ?? starts[index + 1]!
  }

  const rows = { count: identityIndices.length, first: lead / stride, carried }
  const colors = carryColors(batch.colors, before, rows)
  const drawn = { ...batch, ...(colors ? { colors } : {}), positions, identityIndices, retained, lineData, offsets: Uint32Array.of(0, rows.count) }
  return recolor((progress) => {
    for (let index = 0; index < positions.length; index += 1) positions[index] = mix(starts[index]!, ends[index]!, progress)
    return drawn
  }, carryColors(line.colors, before, rows), colors)
}

/**
 * Slides a line whose window of categories drops its first ones and appends new ones. Points that leave keep moving
 * until the plot clip hides them, and arriving points come in from beyond the right edge.
 */
export function slideCategoryLine(
  previous: ChartFrame, before: BatchOf<'polyline'>, next: ChartProjection, batch: ChartPolylineBatch,
  { enter, leave }: { readonly enter: AxisMaps; readonly leave: AxisMaps },
): BatchTween | undefined {
  if (before.offsets.length !== 2 || batch.offsets.length !== 2) return undefined
  const stride = CHART_POINT_STRIDE
  const oldCount = before.identityIndices.length
  const newCount = batch.identityIndices.length
  const firstID = newCount ? next.identities[batch.identityIndices[0]!] : undefined
  let lead = 0
  while (lead < oldCount && getChartFrameDatumID(previous, before, lead) !== firstID) lead += 1
  const kept = oldCount - lead
  if (!lead || !kept || kept > newCount) return undefined
  for (let index = 0; index < kept; index += 1) {
    if (getChartFrameDatumID(previous, before, lead + index) !== next.identities[batch.identityIndices[index]!]) return undefined
  }

  const positions = new Float32Array((lead + newCount) * stride)
  const starts = new Float32Array(positions.length)
  const ends = new Float32Array(positions.length)
  const identityIndices = new Uint32Array(lead + newCount).fill(DRAWN_ONLY_INDEX)
  identityIndices.set(batch.identityIndices, lead)
  const retained = new Map<number, ChartFrameRetainedMark>()
  const carried: Array<readonly [number, number]> = []
  for (let index = 0; index < lead; index += 1) {
    const mark = retainMark(previous, before, index)
    if (mark) retained.set(index, mark)
    carried.push([index, index])
    const offset = index * stride
    starts.set(before.positions.subarray(offset, offset + stride), offset)
    ends[offset] = leave.x.at(before.positions[offset]!)
    ends[offset + 1] = leave.y.at(before.positions[offset + 1]!)
  }
  for (let index = 0; index < newCount; index += 1) {
    const offset = (lead + index) * stride
    const target = index * stride
    ends.set(batch.positions.subarray(target, target + stride), offset)
    if (index < kept) {
      starts.set(before.positions.subarray(offset, offset + stride), offset)
    } else {
      starts[offset] = enter.x.at(batch.positions[target]!)
      starts[offset + 1] = enter.y.at(batch.positions[target + 1]!)
    }
  }

  const rows = { count: identityIndices.length, first: lead, carried }
  const colors = carryColors(batch.colors, before, rows)
  const priorColors = colors?.slice()
  if (priorColors && before.colors) for (let index = 0; index < lead + kept; index += 1) copyColor(priorColors, index, before.colors, index)
  const drawn = { ...batch, ...(colors ? { colors } : {}), positions, identityIndices, retained, offsets: Uint32Array.of(0, rows.count) }
  return recolor((progress) => {
    for (let index = 0; index < positions.length; index += 1) positions[index] = mix(starts[index]!, ends[index]!, progress)
    return drawn
  }, priorColors, colors)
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
