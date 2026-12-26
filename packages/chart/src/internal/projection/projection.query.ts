import type { ChartAggregateRepresentative } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { chartFail, chartOK } from '../chart.result.js'
import type { ChartProjection, ChartProjectionBatch } from './project.js'
import { projectionQueryIndex, type ProjectionQueryIndex } from './query-index.js'
import type { StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'

export interface ChartHitTestInput {
  readonly x: number
  readonly y: number
  readonly radius?: number
  readonly maximumHits?: number
}

interface ChartHitBase {
  readonly kind: 'datum' | 'aggregate'
  readonly layerIndex: number
  readonly batchIndex: number
  readonly primitiveIndex: number
  readonly distanceSquared: number
}

export interface ChartDatumHit<ID extends StableID = StableID> extends ChartHitBase {
  readonly kind: 'datum'
  readonly id: ID
  readonly identityIndex: number
}

export interface ChartAggregateHit extends ChartHitBase {
  readonly kind: 'aggregate'
  readonly id?: never
  readonly identityIndex?: never
  readonly representative: ChartAggregateRepresentative
}

export type ChartHit<ID extends StableID = StableID> = ChartDatumHit<ID> | ChartAggregateHit

export const DEFAULT_CHART_NEAREST_RADIUS = 40

/**
 * The reach in pixels inside which a dot counts as pointed at before any line or bar is searched. The projection
 * does not know how large a host draws a plain point, so this covers the usual dot and a small miss.
 */
const DOT_REACH = 8

export const MAXIMUM_CHART_HITS = 256

export interface ChartHitTestDiagnostics {
  readonly visitedIndexNodes: number
  readonly testedPrimitives: number
  readonly searchedPartitions: number
  readonly retainedCandidates: number
}

export interface ChartHitTestInspection<ID extends StableID = StableID> {
  readonly hits: readonly ChartHit<ID>[]
  readonly diagnostics: ChartHitTestDiagnostics
}

/** Eagerly pays the O(k log k) immutable query-index construction cost. */
export function prepareChartProjectionQueries(projection: ChartProjection): void {
  projectionQueryIndex(projection)
}

export function hitTestChartProjection<ID extends StableID>(
  projection: ChartProjection<ID>,
  input: ChartHitTestInput,
): readonly ChartHit<ID>[] {
  return unwrap(tryHitTestChartProjection(projection, input))
}

/** Runs the production query kernel and reports deterministic work counters. */
export function inspectChartProjectionHitTest<ID extends StableID>(
  projection: ChartProjection<ID>,
  input: ChartHitTestInput,
): ChartHitTestInspection<ID> {
  const diagnostics: MutableDiagnostics = {
    visitedIndexNodes: 0,
    testedPrimitives: 0,
    searchedPartitions: 0,
    retainedCandidates: 0,
  }
  const hits = unwrap(tryHitTestChartProjectionWithDiagnostics(projection, input, diagnostics))
  return Object.freeze({ hits, diagnostics: Object.freeze({ ...diagnostics }) })
}

export function tryHitTestChartProjection<ID extends StableID>(
  projection: ChartProjection<ID>,
  input: ChartHitTestInput,
): ChartResult<readonly ChartHit<ID>[]> {
  return tryHitTestChartProjectionWithDiagnostics(projection, input, null)
}

function tryHitTestChartProjectionWithDiagnostics<ID extends StableID>(
  projection: ChartProjection<ID>,
  input: ChartHitTestInput,
  diagnostics: MutableDiagnostics | null,
): ChartResult<readonly ChartHit<ID>[]> {
  if (input === null || typeof input !== 'object') return invalidQuery('Chart hit coordinates must be finite.')
  let x: number
  let y: number
  let radius: number
  let explicitRadius: boolean
  let maximumHits: number
  try {
    x = input.x
    y = input.y
    const requested = input.radius
    explicitRadius = requested !== undefined
    radius = requested ?? DEFAULT_CHART_NEAREST_RADIUS
    maximumHits = input.maximumHits ?? 1
  } catch {
    return invalidQuery('Chart hit coordinates must be readable.')
  }
  if (!finite(x) || !finite(y)) return invalidQuery('Chart hit coordinates must be finite.')
  if (!finite(radius) || radius < 0 || !Number.isSafeInteger(maximumHits)
    || maximumHits < 0 || maximumHits > MAXIMUM_CHART_HITS) {
    return invalidQuery('Chart hit radius or maximum hit count is invalid.')
  }
  if (maximumHits === 0) return chartOK(Object.freeze([]))
  const index = projectionQueryIndex(projection)
  return chartOK(automaticHits(projection, index, x, y, radius, maximumHits, diagnostics, explicitRadius))
}

type MutableHit<ID extends StableID> = ChartHit<ID>

const POINT_KIND_MASK = 1 << 0

const BUBBLE_KIND_MASK = 1 << 7
const AREA_KIND_MASK = (1 << 2) | (1 << 3) | (1 << 4) | (1 << 6) | BUBBLE_KIND_MASK
const SEGMENT_KIND_MASK = 1 << 5
const RADIAL_SEGMENT_KIND_MASK = 1 << 8
const DOT_KIND_MASK = POINT_KIND_MASK | (1 << 9)

interface MutableDiagnostics {
  visitedIndexNodes: number
  testedPrimitives: number
  searchedPartitions: number
  retainedCandidates: number
}

interface HitCandidate {
  batchIndex: number
  primitiveIndex: number
  endpoint: 0 | 1
  distanceSquared: number
  primaryDistance: number
  secondaryDistance: number
  layerIndex: number
  primitiveOrder: number
  dedupeID: StableID | undefined
  sequence: number
}

interface HitCollector<ID extends StableID> {
  readonly projection: ChartProjection<ID>
  readonly maximumHits: number
  readonly candidates: HitCandidate[]
  readonly diagnostics: MutableDiagnostics | null
  deduped?: Map<StableID, HitCandidate>
  sequence: number
}

function queryNode<ID extends StableID>(
  projection: ChartProjection<ID>, index: ProjectionQueryIndex, nodeIndex: number,
  x: number, y: number, radius: number, acceptedKinds: number,
  hits: HitCollector<ID>, diagnostics: MutableDiagnostics | null, radialKnotsOnly = false,
): void {
  if (diagnostics !== null) diagnostics.visitedIndexNodes += 1
  if (((index.nodeKinds[nodeIndex] as number) & acceptedKinds) === 0
    || !intersectsBounds(index.nodeBounds, nodeIndex * 4, x, y, radius)) return
  const left = index.nodeChildren[nodeIndex * 2] as number
  if (left >= 0) {
    queryNode(projection, index, left, x, y, radius, acceptedKinds, hits, diagnostics, radialKnotsOnly)
    queryNode(projection, index, index.nodeChildren[nodeIndex * 2 + 1] as number, x, y, radius, acceptedKinds, hits, diagnostics, radialKnotsOnly)
    return
  }
  const start = index.nodeRanges[nodeIndex * 2] as number
  const end = start + (index.nodeRanges[nodeIndex * 2 + 1] as number)
  for (let position = start; position < end; position += 1) {
    const record = index.order[position] as number
    if ((acceptedKinds & (1 << (index.kinds[record] as number))) === 0) continue
    const boundsOffset = record * 4
    if (!intersectsBounds(index.bounds, boundsOffset, x, y, radius)) continue
    if (diagnostics !== null) diagnostics.testedPrimitives += 1
    const batchIndex = index.batchIndices[record] as number
    const primitiveIndex = index.primitiveIndices[record] as number
    const batch = projection.batches[batchIndex] as ChartProjectionBatch
    const exact = exactHit(batch, primitiveIndex, x, y, radius, radialKnotsOnly)
    if (exact === null) continue
    const ringOrder = batch.type === 'arc' && batch.hit === 'outer-first' ? -(batch.arcs[primitiveIndex * 6 + 2] as number) : 0
    retainHit(hits, batchIndex, primitiveIndex, exact.endpoint, exact.distanceSquared, exact.distanceSquared, ringOrder)
  }
}

function automaticHits<ID extends StableID>(
  projection: ChartProjection<ID>, index: ProjectionQueryIndex,
  x: number, y: number, nearestRadius: number, maximumHits: number,
  diagnostics: MutableDiagnostics | null,
  explicitRadius: boolean,
): readonly ChartHit<ID>[] {
  if (!insidePlot(projection, x, y)) return Object.freeze([])

  const hits = createHitCollector(projection, maximumHits, diagnostics)
  const kindMask = index.root < 0 ? 0 : index.nodeKinds[index.root] as number
  if ((kindMask & RADIAL_SEGMENT_KIND_MASK) !== 0) {
    queryNode(projection, index, index.root, Math.fround(x), Math.fround(y), 0, RADIAL_SEGMENT_KIND_MASK, hits, diagnostics, true)
    if (hits.candidates.length > 0) return finalizeHits(hits)
  }
  if (index.root >= 0) queryNode(projection, index, index.root, x, y, 0, AREA_KIND_MASK, hits, diagnostics)
  const pointKinds = DOT_KIND_MASK | (explicitRadius ? BUBBLE_KIND_MASK : 0)
  // Among dots alone the nearest one answers below, so they are looked up twice only beside other marks.
  if ((kindMask & DOT_KIND_MASK) !== 0 && (kindMask & ~DOT_KIND_MASK) !== 0) {
    const dots = createHitCollector(projection, maximumHits, diagnostics)
    queryNode(projection, index, index.root, x, y, Math.min(nearestRadius, DOT_REACH), DOT_KIND_MASK, dots, diagnostics)
    if (dots.candidates.length > 0) {
      if (hits.candidates.length > 0) return stackedHits(finalizeHits(dots), finalizeHits(hits), maximumHits)
      queryNode(projection, index, index.root, x, y, nearestRadius, pointKinds, hits, diagnostics)
      return finalizeHits(hits)
    }
  }
  if (hits.candidates.length > 0) return finalizeHits(hits)
  const segments = SEGMENT_KIND_MASK | RADIAL_SEGMENT_KIND_MASK
  if ((kindMask & segments) !== 0) {
    queryNode(projection, index, index.root, x, y, nearestRadius, segments, hits, diagnostics)
  }
  if (hits.candidates.length > 0) return finalizeHits(hits)

  nearestPolylineHits(projection, x, y, hits, diagnostics)
  if (hits.candidates.length > 0) return finalizeHits(hits)

  nearestBarHits(projection, index, x, y, hits, diagnostics)
  if (hits.candidates.length > 0) return finalizeHits(hits)

  if (index.root >= 0) queryNode(projection, index, index.root, x, y, nearestRadius, pointKinds, hits, diagnostics)
  return finalizeHits(hits)
}

/** Names the dots and the areas under one position, starting with the kind whose first mark is drawn on top. */
function stackedHits<ID extends StableID>(
  dots: readonly ChartHit<ID>[], areas: readonly ChartHit<ID>[], maximumHits: number,
): readonly ChartHit<ID>[] {
  const dotsOnTop = (dots[0]?.layerIndex ?? -1) >= (areas[0]?.layerIndex ?? -1)
  return Object.freeze((dotsOnTop ? [...dots, ...areas] : [...areas, ...dots]).slice(0, maximumHits))
}

function nearestPolylineHits<ID extends StableID>(
  projection: ChartProjection<ID>, x: number, y: number,
  hits: HitCollector<ID>, diagnostics: MutableDiagnostics | null,
): void {
  for (let batchIndex = 0; batchIndex < projection.batches.length; batchIndex += 1) {
    const batch = projection.batches[batchIndex] as ChartProjectionBatch
    if (batch.type !== 'polyline' || batch.hit !== undefined || batch.identityIndices.length === 0) continue
    if (diagnostics !== null) diagnostics.searchedPartitions += 1
    const count = batch.identityIndices.length
    const insertion = lowerBoundPosition(batch.positions, count, x)
    const left = insertion > 0 ? insertion - 1 : -1
    const right = insertion < count ? insertion : -1
    const leftDistance = left < 0 ? Number.POSITIVE_INFINITY : Math.abs(x - (batch.positions[left * 2] as number))
    const rightDistance = right < 0 ? Number.POSITIVE_INFINITY : Math.abs(x - (batch.positions[right * 2] as number))
    const nearestDistance = Math.min(leftDistance, rightDistance)
    if (left >= 0 && leftDistance === nearestDistance) {
      appendPolylineCoordinateHits(projection, batch, batchIndex, batch.positions[left * 2] as number, x, y, hits, diagnostics)
    }
    if (right >= 0 && rightDistance === nearestDistance
      && (left < 0 || (batch.positions[right * 2] as number) !== (batch.positions[left * 2] as number))) {
      appendPolylineCoordinateHits(projection, batch, batchIndex, batch.positions[right * 2] as number, x, y, hits, diagnostics)
    }
  }
}

function appendPolylineCoordinateHits<ID extends StableID>(
  projection: ChartProjection<ID>, batch: Extract<ChartProjectionBatch, { readonly type: 'polyline' }>, batchIndex: number,
  coordinate: number, x: number, y: number, hits: HitCollector<ID>, diagnostics: MutableDiagnostics | null,
): void {
  const count = batch.identityIndices.length
  const start = lowerBoundPosition(batch.positions, count, coordinate)
  const end = upperBoundPosition(batch.positions, count, coordinate)
  for (let vertex = start; vertex < end; vertex += 1) {
    if (diagnostics !== null) diagnostics.testedPrimitives += 1
    const px = batch.positions[vertex * 2] as number
    const py = batch.positions[vertex * 2 + 1] as number
    const primitive = Math.min(vertex, Math.max(0, count - 2))
    const endpoint: 0 | 1 = vertex > primitive ? 1 : 0
    const distanceSquared = squared(x - px) + squared(y - py)
    retainHit(hits, batchIndex, primitive, endpoint, distanceSquared, Math.abs(x - px), Math.abs(y - py))
  }
}

function nearestBarHits<ID extends StableID>(
  projection: ChartProjection<ID>, index: ProjectionQueryIndex,
  x: number, y: number, hits: HitCollector<ID>, diagnostics: MutableDiagnostics | null,
): void {
  appendNearestBarAxisHits(projection, index, index.verticalBarOrder, 0, x, y, hits, diagnostics)
  appendNearestBarAxisHits(projection, index, index.horizontalBarOrder, 1, y, x, hits, diagnostics)
}

function appendNearestBarAxisHits<ID extends StableID>(
  projection: ChartProjection<ID>, index: ProjectionQueryIndex, order: Uint32Array, axisOffset: 0 | 1,
  coordinate: number, secondaryCoordinate: number, hits: HitCollector<ID>, diagnostics: MutableDiagnostics | null,
): void {
  if (order.length === 0) return
  if (diagnostics !== null) diagnostics.searchedPartitions += 1
  const insertion = lowerBoundRecords(index.bounds, order, axisOffset, coordinate)
  const left = insertion > 0 ? insertion - 1 : -1
  const right = insertion < order.length ? insertion : -1
  const leftCenter = left < 0 ? Number.NaN : recordCenter(index.bounds, order[left] as number, axisOffset)
  const rightCenter = right < 0 ? Number.NaN : recordCenter(index.bounds, order[right] as number, axisOffset)
  const leftDistance = left < 0 ? Number.POSITIVE_INFINITY : Math.abs(coordinate - leftCenter)
  const rightDistance = right < 0 ? Number.POSITIVE_INFINITY : Math.abs(coordinate - rightCenter)
  const nearestDistance = Math.min(leftDistance, rightDistance)
  if (left >= 0 && leftDistance === nearestDistance) {
    appendBarCenterHits(projection, index, order, axisOffset, leftCenter, coordinate, secondaryCoordinate, hits, diagnostics)
  }
  if (right >= 0 && rightDistance === nearestDistance && (left < 0 || rightCenter !== leftCenter)) {
    appendBarCenterHits(projection, index, order, axisOffset, rightCenter, coordinate, secondaryCoordinate, hits, diagnostics)
  }
}

function appendBarCenterHits<ID extends StableID>(
  projection: ChartProjection<ID>, index: ProjectionQueryIndex, order: Uint32Array, axisOffset: 0 | 1,
  center: number, coordinate: number, secondaryCoordinate: number,
  hits: HitCollector<ID>, diagnostics: MutableDiagnostics | null,
): void {
  const start = lowerBoundRecords(index.bounds, order, axisOffset, center)
  const end = upperBoundRecords(index.bounds, order, axisOffset, center)
  const secondaryOffset = axisOffset === 0 ? 1 : 0
  for (let position = start; position < end; position += 1) {
    if (diagnostics !== null) diagnostics.testedPrimitives += 1
    const record = order[position] as number
    const boundsOffset = record * 4
    const secondaryDistance = distanceToInterval(
      secondaryCoordinate,
      index.bounds[boundsOffset + secondaryOffset] as number,
      index.bounds[boundsOffset + secondaryOffset + 2] as number,
    )
    const primaryDistance = Math.abs(coordinate - center)
    const batchIndex = index.batchIndices[record] as number
    const primitiveIndex = index.primitiveIndices[record] as number
    retainHit(
      hits,
      batchIndex,
      primitiveIndex,
      0,
      squared(primaryDistance) + squared(secondaryDistance),
      primaryDistance,
      secondaryDistance,
    )
  }
}

function createHitCollector<ID extends StableID>(
  projection: ChartProjection<ID>, maximumHits: number, diagnostics: MutableDiagnostics | null,
): HitCollector<ID> {
  return { projection, maximumHits, candidates: [], diagnostics, sequence: 0 }
}

function retainHit<ID extends StableID>(
  collector: HitCollector<ID>, batchIndex: number, primitiveIndex: number, endpoint: 0 | 1,
  distanceSquared: number, primaryDistance: number, secondaryDistance: number,
): void {
  if (!hasPublicHit(collector.projection, batchIndex, primitiveIndex, endpoint)) return
  const batch = collector.projection.batches[batchIndex] as ChartProjectionBatch
  const layerIndex = batch.layerIndex
  const reverseOrder = paintsOver(batch)
  const primitiveOrder = batch.type === 'polyline' && batch.hit === 'radial'
    ? hitRepresentativeIndex(batch, primitiveIndex, endpoint) : reverseOrder ? -primitiveIndex : primitiveIndex
  const dedupeID = batch.type === 'polygon' || (batch.type === 'polyline' && batch.draw !== undefined)
    ? collector.projection.identities[identityFor(batch, primitiveIndex, endpoint)] : undefined
  const sequence = collector.sequence
  collector.sequence += 1
  const heap = collector.candidates
  const duplicate = dedupeID === undefined ? undefined : collector.deduped?.get(dedupeID)
  if (duplicate === undefined && heap.length < collector.maximumHits) {
    const candidate = { batchIndex, primitiveIndex, endpoint, distanceSquared, primaryDistance, secondaryDistance, layerIndex, primitiveOrder, sequence, dedupeID }
    heap.push(candidate)
    if (dedupeID !== undefined) (collector.deduped ??= new Map()).set(dedupeID, candidate)
    if (collector.diagnostics !== null) collector.diagnostics.retainedCandidates = Math.max(collector.diagnostics.retainedCandidates, heap.length)
    siftHitUp(heap, heap.length - 1)
    return
  }
  const worst = duplicate ?? heap[0] as HitCandidate
  if (compareHitValues(primaryDistance, secondaryDistance, layerIndex, primitiveOrder, sequence, worst) >= 0) return
  worst.batchIndex = batchIndex
  worst.primitiveIndex = primitiveIndex
  worst.endpoint = endpoint
  worst.distanceSquared = distanceSquared
  worst.primaryDistance = primaryDistance
  worst.secondaryDistance = secondaryDistance
  worst.layerIndex = layerIndex
  worst.primitiveOrder = primitiveOrder
  worst.sequence = sequence
  if (worst.dedupeID !== undefined) collector.deduped?.delete(worst.dedupeID)
  worst.dedupeID = dedupeID
  if (dedupeID !== undefined) (collector.deduped ??= new Map()).set(dedupeID, worst)
  siftHitDown(heap, duplicate === undefined ? 0 : heap.indexOf(duplicate))
}

/** Whether the marks of a batch cover each other as they are painted, so that the last of those at a point is the one on top. */
function paintsOver(batch: ChartProjectionBatch): boolean {
  switch (batch.type) {
    case 'rectangle': return batch.hit === 'exact'
    case 'arc': return batch.hit === 'outer-first'
    case 'point': return batch.radii !== undefined
    case 'cell': return true
    // Ribbons cross each other. The triangles of a band or a radar series are parts of one shape.
    case 'polygon': return batch.hit !== 'radial' && batch.knotX === undefined
    case 'polyline': return false
  }
}

function hasPublicHit<ID extends StableID>(
  projection: ChartProjection<ID>, batchIndex: number, primitiveIndex: number, endpoint: 0 | 1,
): boolean {
  const batch = projection.batches[batchIndex] as ChartProjectionBatch
  const representativeIndex = hitRepresentativeIndex(batch, primitiveIndex, endpoint)
  if (batch.representatives?.[representativeIndex] !== undefined) return true
  return projection.identities[identityFor(batch, primitiveIndex, endpoint)] !== undefined
}

function siftHitUp(heap: HitCandidate[], start: number): void {
  let index = start
  while (index > 0) {
    const parent = (index - 1) >> 1
    if (compareHitCandidates(heap[index] as HitCandidate, heap[parent] as HitCandidate) <= 0) return
    const current = heap[index] as HitCandidate
    heap[index] = heap[parent] as HitCandidate
    heap[parent] = current
    index = parent
  }
}

function siftHitDown(heap: HitCandidate[], start: number): void {
  let index = start
  while (true) {
    const left = index * 2 + 1
    if (left >= heap.length) return
    const right = left + 1
    let worst = left
    if (right < heap.length && compareHitCandidates(heap[right] as HitCandidate, heap[left] as HitCandidate) > 0) worst = right
    if (compareHitCandidates(heap[worst] as HitCandidate, heap[index] as HitCandidate) <= 0) return
    const current = heap[index] as HitCandidate
    heap[index] = heap[worst] as HitCandidate
    heap[worst] = current
    index = worst
  }
}

function compareHitCandidates(left: HitCandidate, right: HitCandidate): number {
  return compareHitValues(
    left.primaryDistance,
    left.secondaryDistance,
    left.layerIndex,
    left.primitiveOrder,
    left.sequence,
    right,
  )
}

function compareHitValues(
  primaryDistance: number, secondaryDistance: number, layerIndex: number,
  primitiveOrder: number, sequence: number, right: HitCandidate,
): number {
  return primaryDistance - right.primaryDistance
    || secondaryDistance - right.secondaryDistance
    || right.layerIndex - layerIndex
    || primitiveOrder - right.primitiveOrder
    || sequence - right.sequence
}

function hitFor<ID extends StableID>(
  projection: ChartProjection<ID>, batchIndex: number, primitiveIndex: number,
  endpoint: 0 | 1, distanceSquared: number,
): MutableHit<ID> | null {
  const batch = projection.batches[batchIndex] as ChartProjectionBatch
  const representativeIndex = hitRepresentativeIndex(batch, primitiveIndex, endpoint)
  const representative = batch.representatives?.[representativeIndex]
  if (representative?.kind === 'aggregate') {
    return { kind: 'aggregate', representative, layerIndex: batch.layerIndex, batchIndex, primitiveIndex, distanceSquared }
  }
  const identityIndex = identityFor(batch, primitiveIndex, endpoint)
  const id = representative?.kind === 'datum' ? representative.id as ID : projection.identities[identityIndex]
  return id === undefined
    ? null
    : { kind: 'datum', id, identityIndex, layerIndex: batch.layerIndex, batchIndex, primitiveIndex, distanceSquared }
}

function finalizeHits<ID extends StableID>(collector: HitCollector<ID>): readonly ChartHit<ID>[] {
  collector.candidates.sort(compareHitCandidates)
  const hits: MutableHit<ID>[] = []
  for (const candidate of collector.candidates) {
    const hit = hitFor(
      collector.projection,
      candidate.batchIndex,
      candidate.primitiveIndex,
      candidate.endpoint,
      candidate.distanceSquared,
    )
    if (hit !== null) hits.push(Object.freeze(hit))
  }
  return Object.freeze(hits)
}

function insidePlot(projection: ChartProjection, x: number, y: number): boolean {
  const plot = projection.layout?.plot ?? { x: 0, y: 0, width: projection.viewport.width, height: projection.viewport.height }
  return x >= plot.x && x <= plot.x + plot.width && y >= plot.y && y <= plot.y + plot.height
}

function lowerBoundPosition(positions: Float32Array, count: number, coordinate: number): number {
  let low = 0
  let high = count
  while (low < high) {
    const middle = (low + high) >>> 1
    if ((positions[middle * 2] as number) < coordinate) low = middle + 1
    else high = middle
  }
  return low
}

function upperBoundPosition(positions: Float32Array, count: number, coordinate: number): number {
  let low = 0
  let high = count
  while (low < high) {
    const middle = (low + high) >>> 1
    if ((positions[middle * 2] as number) <= coordinate) low = middle + 1
    else high = middle
  }
  return low
}

function lowerBoundRecords(bounds: Float32Array, order: Uint32Array, axisOffset: 0 | 1, coordinate: number): number {
  let low = 0
  let high = order.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (recordCenter(bounds, order[middle] as number, axisOffset) < coordinate) low = middle + 1
    else high = middle
  }
  return low
}

function upperBoundRecords(bounds: Float32Array, order: Uint32Array, axisOffset: 0 | 1, coordinate: number): number {
  let low = 0
  let high = order.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (recordCenter(bounds, order[middle] as number, axisOffset) <= coordinate) low = middle + 1
    else high = middle
  }
  return low
}

function recordCenter(bounds: Float32Array, record: number, axisOffset: 0 | 1): number {
  const offset = record * 4 + axisOffset
  return ((bounds[offset] as number) + (bounds[offset + 2] as number)) * 0.5
}

function distanceToInterval(value: number, minimum: number, maximum: number): number {
  return value < minimum ? minimum - value : value > maximum ? value - maximum : 0
}

function exactHit(
  batch: ChartProjectionBatch, primitive: number, x: number, y: number, radius: number, radialKnotsOnly: boolean,
): { readonly distanceSquared: number; readonly endpoint: 0 | 1 } | null {
  const maximumDistance = radius * radius
  if (batch.type === 'point') {
    const offset = primitive * 2
    const dx = x - (batch.positions[offset] as number), dy = y - (batch.positions[offset + 1] as number)
    const size = batch.radii?.[primitive]
    const distanceSquared = size === undefined ? squared(dx) + squared(dy) : squared(Math.max(0, Math.hypot(dx, dy) - size))
    return distanceSquared <= maximumDistance ? { distanceSquared, endpoint: 0 } : null
  }
  if (batch.type === 'polyline') {
    const positions = batch.draw?.segments ?? batch.positions
    const offset = primitive * (batch.draw === undefined ? 2 : 4)
    const next = Math.min(offset + 2, positions.length - 2)
    const x1 = positions[offset] as number, y1 = positions[offset + 1] as number
    const x2 = positions[next] as number, y2 = positions[next + 1] as number
    if (radialKnotsOnly) {
      if (x === x1 && y === y1) return { distanceSquared: 0, endpoint: 0 }
      return x === x2 && y === y2 ? { distanceSquared: 0, endpoint: 1 } : null
    }
    return segmentDistance(x, y, x1, y1, x2, y2, maximumDistance)
  }
  if (batch.type === 'rectangle') return rectangleDistance(batch.rectangles, primitive * 4, x, y, batch.hit === 'exact' ? 0 : maximumDistance)
  if (batch.type === 'cell') return rectangleDistance(batch.cells, primitive * 5, x, y, maximumDistance)
  if (batch.type === 'polygon') {
    const first = (batch.triangles[primitive * 3] as number) * 2
    const second = (batch.triangles[primitive * 3 + 1] as number) * 2
    const third = (batch.triangles[primitive * 3 + 2] as number) * 2
    const x1 = batch.positions[first] as number, y1 = batch.positions[first + 1] as number
    const x2 = batch.positions[second] as number, y2 = batch.positions[second + 1] as number
    const x3 = batch.positions[third] as number, y3 = batch.positions[third + 1] as number
    const area = triangleSide(x1, y1, x2, y2, x3, y3)
    if (area === 0 || triangleSide(x1, y1, x2, y2, x, y) * area < 0
      || triangleSide(x2, y2, x3, y3, x, y) * area < 0 || triangleSide(x3, y3, x1, y1, x, y) * area < 0) return null
    if (batch.hit === 'radial') {
      const first = directionAlignment(x - x1, y - y1, x2 - x1, y2 - y1)
      const second = directionAlignment(x - x1, y - y1, x3 - x1, y3 - y1)
      return { distanceSquared: 0, endpoint: second > first ? 1 : 0 }
    }
    const firstX = batch.knotX?.[primitive * 2]
    const secondX = batch.knotX?.[primitive * 2 + 1]
    const endpoint = firstX !== undefined && secondX !== undefined && Math.abs(x - secondX) < Math.abs(x - firstX) ? 1 : 0
    return { distanceSquared: 0, endpoint }
  }
  const offset = primitive * 6
  const dx = x - (batch.arcs[offset] as number)
  const dy = y - (batch.arcs[offset + 1] as number)
  const distance = Math.hypot(dx, dy)
  const inner = batch.arcs[offset + 2] as number
  const outer = batch.arcs[offset + 3] as number
  const angle = normalizedAngle(Math.atan2(dy, dx))
  const rawStart = batch.arcs[offset + 4] as number
  const rawEnd = batch.arcs[offset + 5] as number
  if (rawEnd <= rawStart) return null
  if (batch.hit === 'outer-first') {
    const packedAngle = Math.fround(angle)
    const onSeam = packedAngle === 0 && rawEnd === Math.fround(Math.PI * 2)
    const edgeTolerance = Math.max(distance, outer) * Number.EPSILON * 4
    if (outer <= inner || distance < inner - edgeTolerance || distance > outer + edgeTolerance
      || (!onSeam && (packedAngle < rawStart || packedAngle > rawEnd))) return null
    return { distanceSquared: 0, endpoint: 0 }
  }
  const start = normalizedAngle(rawStart)
  const end = normalizedAngle(rawEnd)
  const inAngle = rawEnd - rawStart >= Math.PI * 2 - 1e-6
    || (start <= end ? angle >= start && angle <= end : angle >= start || angle <= end)
  if (!inAngle || distance < inner - radius || distance > outer + radius) return null
  const radialDistance = distance < inner ? inner - distance : distance > outer ? distance - outer : 0
  return { distanceSquared: radialDistance * radialDistance, endpoint: 0 }
}

function directionAlignment(x: number, y: number, directionX: number, directionY: number): number {
  return (x * directionX + y * directionY) / Math.hypot(directionX, directionY)
}

function triangleSide(x1: number, y1: number, x2: number, y2: number, x: number, y: number): number {
  return (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)
}

function segmentDistance(
  x: number, y: number, x1: number, y1: number, x2: number, y2: number, maximumDistance: number,
): { readonly distanceSquared: number; readonly endpoint: 0 | 1 } | null {
  const dx = x2 - x1
  const dy = y2 - y1
  const lengthSquared = dx * dx + dy * dy
  const ratio = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared))
  const distanceSquared = squared(x - (x1 + ratio * dx)) + squared(y - (y1 + ratio * dy))
  return distanceSquared <= maximumDistance ? { distanceSquared, endpoint: ratio <= 0.5 ? 0 : 1 } : null
}

function rectangleDistance(
  values: Float32Array, offset: number, x: number, y: number, maximumDistance: number,
): { readonly distanceSquared: number; readonly endpoint: 0 } | null {
  const left = values[offset] as number
  const top = values[offset + 1] as number
  const right = left + (values[offset + 2] as number)
  const bottom = top + (values[offset + 3] as number)
  const dx = x < left ? left - x : x > right ? x - right : 0
  const dy = y < top ? top - y : y > bottom ? y - bottom : 0
  const distanceSquared = dx * dx + dy * dy
  return distanceSquared <= maximumDistance ? { distanceSquared, endpoint: 0 } : null
}

function identityFor(batch: ChartProjectionBatch, primitive: number, endpoint: 0 | 1): number {
  if (batch.type === 'polygon' && endpoint === 1 && batch.otherIdentityIndices !== undefined) return batch.otherIdentityIndices[primitive] as number
  return batch.identityIndices[hitRepresentativeIndex(batch, primitive, endpoint)] as number
}

function hitRepresentativeIndex(batch: ChartProjectionBatch, primitive: number, endpoint: 0 | 1): number {
  return batch.type === 'polyline'
    ? batch.draw?.endpoints[primitive * 2 + endpoint] ?? Math.min(batch.identityIndices.length - 1, primitive + endpoint)
    : primitive
}

function intersectsBounds(bounds: Float32Array, offset: number, x: number, y: number, radius: number): boolean {
  return (bounds[offset] as number) <= x + radius && (bounds[offset + 2] as number) >= x - radius
    && (bounds[offset + 1] as number) <= y + radius && (bounds[offset + 3] as number) >= y - radius
}

function normalizedAngle(angle: number): number {
  const full = Math.PI * 2
  const normalized = angle % full
  return normalized < 0 ? normalized + full : normalized
}

export interface ChartColumnQueryInput {
  readonly x: number
  readonly y: number
  /** Keep this layer while it is no more than `hysteresis` pixels farther than the closest one. */
  readonly previousLayerIndex?: number | undefined
  readonly hysteresis?: number
  /** Pixels outside the plot that still select its edge column. */
  readonly slack?: number
}

export interface ChartColumnHit<ID extends StableID = StableID> {
  readonly id: ID
  readonly identityIndex: number
  readonly layerIndex: number
  readonly batchIndex: number
  readonly primitiveIndex: number
}

/**
 * Pick the line vertex in the x column nearest the point, then the closest series in that column.
 * A previous series is kept until another is clearly closer, so crossing lines do not flicker.
 * Returns null outside the plot or when no line vertex lies inside it.
 */
export function queryChartColumn<ID extends StableID>(
  projection: ChartProjection<ID>,
  input: ChartColumnQueryInput,
): ChartColumnHit<ID> | null {
  const { x, y, previousLayerIndex, hysteresis = 14, slack = 12 } = input
  const plot = projection.layout?.plot
  if (!plot || !finite(x) || !finite(y)) return null
  if (x < plot.x - slack || x > plot.x + plot.width + slack || y < plot.y - slack || y > plot.y + plot.height + slack) return null
  let column = Number.POSITIVE_INFINITY
  let candidates: (ChartColumnHit<ID> & { readonly distance: number })[] = []
  for (let batchIndex = 0; batchIndex < projection.batches.length; batchIndex++) {
    const batch = projection.batches[batchIndex]!
    // An observation between two gaps of a line is drawn as a dot of its own part.
    if (batch.type !== 'polyline' && !(batch.type === 'point' && batch.part !== undefined)) continue
    for (let index = 0; index < batch.identityIndices.length; index++) {
      const px = batch.positions[index * 2]!, py = batch.positions[index * 2 + 1]!
      const identityIndex = batch.identityIndices[index]!
      const id = projection.identities[identityIndex]
      if (id === undefined || !finite(px) || !finite(py)
        || px < plot.x - 0.5 || px > plot.x + plot.width + 0.5 || py < plot.y - 0.5 || py > plot.y + plot.height + 0.5) continue
      // Vertices within half a pixel share a column.
      const dx = Math.abs(px - x)
      if (dx < column - 0.5) { column = dx; candidates = [] }
      if (Math.abs(dx - column) <= 0.5) {
        candidates.push({ id, identityIndex, layerIndex: batch.layerIndex, batchIndex, primitiveIndex: index, distance: Math.abs(py - y) })
      }
    }
  }
  if (candidates.length === 0) return null
  let best = candidates[0]!
  let kept: typeof best | undefined
  for (const candidate of candidates) {
    if (candidate.distance < best.distance) best = candidate
    if (candidate.layerIndex === previousLayerIndex && (kept === undefined || candidate.distance < kept.distance)) kept = candidate
  }
  const { distance: _distance, ...chosen } = kept && kept.distance - best.distance < hysteresis ? kept : best
  return Object.freeze(chosen)
}

export interface ChartAxisBandMark<K> {
  /** Marks with the same key share one band, such as every series at one x value. */
  readonly key: K
  /** The mark's coordinate along the axis. */
  readonly position: number
}

export interface ChartAxisBand<K> {
  readonly key: K
  /** The middle of the group's marks along the axis. */
  readonly position: number
  readonly start: number
  readonly end: number
}

export interface ChartAxisBands<K> {
  /** Bands ordered along the axis, each reaching halfway to its neighbors and to the extent edges. */
  readonly bands: readonly ChartAxisBand<K>[]
  /** The band containing a coordinate, or undefined outside the extent. */
  at(position: number): ChartAxisBand<K> | undefined
}

/** Group marks by key along one axis and split the extent at the midpoints between groups. */
export function createChartAxisBands<K>(marks: Iterable<ChartAxisBandMark<K>>, extent: { readonly start: number; readonly end: number }): ChartAxisBands<K> {
  const groups = new Map<K, { minimum: number; maximum: number }>()
  for (const { key, position } of marks) {
    if (!finite(position)) continue
    const group = groups.get(key)
    if (group) { group.minimum = Math.min(group.minimum, position); group.maximum = Math.max(group.maximum, position) }
    else groups.set(key, { minimum: position, maximum: position })
  }
  const ordered = Array.from(groups, ([key, { minimum, maximum }]) => ({ key, position: (minimum + maximum) / 2 }))
    .sort((first, second) => first.position - second.position)
  const bands = Object.freeze(ordered.map(({ key, position }, index) => Object.freeze({
    key, position,
    start: index === 0 ? extent.start : (ordered[index - 1]!.position + position) / 2,
    end: index === ordered.length - 1 ? extent.end : (position + ordered[index + 1]!.position) / 2,
  })))
  return Object.freeze({
    bands,
    at(position: number) {
      if (!finite(position) || position < extent.start || position > extent.end) return undefined
      let low = 0, high = bands.length
      while (low < high) {
        const middle = (low + high) >>> 1
        if (position > bands[middle]!.end) low = middle + 1
        else high = middle
      }
      return bands[low]
    },
  })
}

function invalidQuery<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-query-invalid', message)
}

function squared(value: number): number { return value * value }

function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value) }
