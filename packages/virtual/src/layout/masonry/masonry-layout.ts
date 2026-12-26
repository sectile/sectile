import type { StableID } from '@sectile/core'
import type { VirtualResult } from '../../error.js'
import { tryApplySequencePatch, tryCreateSequence, type Sequence, type SequencePatch } from '@sectile/core/sequence'
import { asTransitionRejection, unwrap } from '@sectile/core/result'
import { invalidateExactExtents, tryCreateExtentIndex, tryCreateUniformExtentIndex, type Extent, type ExtentIndex, type ExtentUpdate } from '../../indexes/extent-index.js'
import { fail, isRecord, isSequencePatch, measurementBatchFailure, noOp, ok } from '../../foundation.js'
import { uniformExtentMetadata } from '../../indexes/extent-metadata.js'
import { masonryInternals, registerMasonryInternals } from './internals.js'
import {
  createMasonryLanes, indexedMasonryPlacement, masonryLaneAt, spliceMasonryLanes, uniformMasonryLanes,
  updateMasonryLanes, visitMasonryLane, type MasonryLaneChooser, type MasonryLanes,
} from './lanes.js'
import { extentValue } from '../track.js'
import type { LinearAxis, LinearFlow } from '../track.js'
import {
  alignedScrollOffset, anchorForPlan, normalizeQuery, pointDelta, placedIn, scrollTargetViewport, ZERO_POINT,
  type VirtualAnchor, type VirtualLayoutMutation, type VirtualLayoutPlan, type VirtualLayoutStrategy,
  type VirtualMeasurementBatch, type VirtualMeasurementShrink, type VirtualPlacement, type VirtualPoint, type VirtualQueryInput,
  type VirtualRect, type VirtualScrollAlignment,
} from '../layout.js'
import { largestMeasurementShrink, measurementPrefetch, prepareVirtualPrefetch } from '../prefetch.js'

export type MasonryPlacementPolicy = 'shortest' | 'round-robin'
export type MasonryMeasurementPolicy = 'repack' | 'preserve-lanes'

const masonryLayoutStateBrand: unique symbol = Symbol('SectileMasonryLayoutState')

export interface MasonryLayoutState<ID extends StableID = StableID, Policy extends MasonryMeasurementPolicy = MasonryMeasurementPolicy> {
  readonly [masonryLayoutStateBrand]: true
  readonly domain: Sequence<ID>
  readonly extents: ExtentIndex
  readonly axis: LinearAxis
  readonly flow: LinearFlow
  readonly laneCount: number
  readonly laneExtent: number
  readonly laneGap: number
  readonly itemGap: number
  readonly placementPolicy: MasonryPlacementPolicy
  readonly measurementPolicy: Policy
  readonly maxLanes: number
  readonly generation: number
}

export interface MasonryLayoutSnapshot<ID extends StableID = StableID> {
  readonly schemaVersion: 1
  readonly kind: 'masonry'
  readonly ids: readonly ID[]
  readonly sequenceMaxItems: number
  readonly sequenceMaxIDCodeUnits: number
  readonly extents: readonly Extent[]
  readonly extentMaxItems: number
  readonly axis: LinearAxis
  readonly flow: LinearFlow
  readonly laneCount: number
  readonly laneExtent: number
  readonly laneGap: number
  readonly itemGap: number
  readonly placementPolicy: MasonryPlacementPolicy
  readonly maxLanes: number
  readonly generation: number
}

export interface MasonryLayoutSnapshotV2<ID extends StableID = StableID> extends Omit<MasonryLayoutSnapshot<ID>, 'schemaVersion'> {
  readonly schemaVersion: 2
  readonly measurementPolicy: 'preserve-lanes'
  /** null encodes arithmetic lane assignment. */
  readonly assignments: readonly number[] | null
}

export type MasonryLayoutSnapshotData<ID extends StableID = StableID> = MasonryLayoutSnapshot<ID> | MasonryLayoutSnapshotV2<ID>

type MasonryLayoutStateData<ID extends StableID = StableID> = Omit<
  MasonryLayoutState<ID>,
  typeof masonryLayoutStateBrand
>

export interface MasonryLayoutInput {
  readonly axis?: LinearAxis
  readonly flow?: LinearFlow
  readonly laneCount: number
  readonly laneExtent: number
  readonly laneGap?: number
  readonly itemGap?: number
  readonly placementPolicy?: MasonryPlacementPolicy
  readonly measurementPolicy?: MasonryMeasurementPolicy
  readonly maxLanes?: number
}

export interface MasonryMeasurement { readonly index: number; readonly extent: Extent }

export type MasonryMutation<ID extends StableID = StableID> =
  | { readonly type: 'items'; readonly patch: SequencePatch<ID>; readonly insertedExtents?: readonly Extent[] }
  | { readonly type: 'repack' }
  | { readonly type: 'replace-extents'; readonly extents: ExtentIndex }
  | {
    readonly type: 'geometry'
    readonly laneCount?: number
    readonly laneExtent?: number
    readonly laneGap?: number
    readonly itemGap?: number
    readonly axis?: LinearAxis
    readonly flow?: LinearFlow
    readonly placementPolicy?: MasonryPlacementPolicy
    readonly invalidateMeasurements?: boolean
  }

export interface MasonryPlacement<ID extends StableID = StableID> extends VirtualPlacement<ID> { readonly lane: number }
export interface MasonryLayoutPlan<ID extends StableID = StableID> extends VirtualLayoutPlan<ID> { readonly placements: readonly MasonryPlacement<ID>[] }

interface LogicalPlacement<ID extends StableID> {
  readonly id: ID
  readonly index: number
  readonly lane: number
  readonly start: number
  readonly extent: number
}

interface MaterializedMasonryInternals<ID extends StableID> {
  readonly kind: 'packed'
  readonly extent: null
  readonly placements: readonly LogicalPlacement<ID>[]
  readonly lanes: readonly (readonly LogicalPlacement<ID>[])[]
  readonly contentMain: number
  readonly recomputeStart: number
}

interface UniformMasonryInternals {
  readonly kind: 'uniform'
  readonly extent: number
  readonly contentMain: number
  readonly recomputeStart: 0
}

type MasonryInternals<ID extends StableID> = MaterializedMasonryInternals<ID> | UniformMasonryInternals | MasonryLanes

interface MasonryReuse<ID extends StableID> {
  readonly previous: MasonryInternals<ID>
  readonly recomputeStart: number
}

export const masonryLayoutStrategy: VirtualLayoutStrategy<MasonryLayoutState, StableID, MasonryMeasurement, MasonryMutation> = Object.freeze({
  kind: 'masonry',
  supportsPrefetch: true,
  tryQuery: (state: MasonryLayoutState, input: VirtualQueryInput) => tryQueryMasonryLayout(state, input),
  tryMeasure: (state: MasonryLayoutState, batch: VirtualMeasurementBatch<MasonryMeasurement>) => tryApplyMasonryMeasurements(state, batch),
  tryMutate: (state: MasonryLayoutState, input: { readonly mutation: MasonryMutation; readonly anchor?: VirtualAnchor | null }) => tryApplyMasonryMutation(state, input.mutation, input.anchor),
  tryScrollTarget: (state: MasonryLayoutState, id: StableID, viewport: VirtualRect, alignment?: VirtualScrollAlignment) => tryMasonryScrollTarget(state, id, viewport, alignment),
})

export function createMasonryLayout<ID extends StableID, Policy extends MasonryMeasurementPolicy>(domain: Sequence<ID>, extents: ExtentIndex, input: MasonryLayoutInput & { readonly measurementPolicy: Policy }): MasonryLayoutState<ID, Policy>
export function createMasonryLayout<ID extends StableID>(domain: Sequence<ID>, extents: ExtentIndex, input: MasonryLayoutInput & { readonly measurementPolicy?: 'repack' }): MasonryLayoutState<ID, 'repack'>
export function createMasonryLayout<ID extends StableID>(domain: Sequence<ID>, extents: ExtentIndex, input: MasonryLayoutInput): MasonryLayoutState<ID>
export function createMasonryLayout<ID extends StableID>(domain: Sequence<ID>, extents: ExtentIndex, input: MasonryLayoutInput): MasonryLayoutState<ID> {
  return unwrap(tryCreateMasonryLayout(domain, extents, input))
}

export function tryCreateMasonryLayout<ID extends StableID, Policy extends MasonryMeasurementPolicy>(domain: Sequence<ID>, extents: ExtentIndex, input: MasonryLayoutInput & { readonly measurementPolicy: Policy }): VirtualResult<MasonryLayoutState<ID, Policy>>
export function tryCreateMasonryLayout<ID extends StableID>(domain: Sequence<ID>, extents: ExtentIndex, input: MasonryLayoutInput & { readonly measurementPolicy?: 'repack' }): VirtualResult<MasonryLayoutState<ID, 'repack'>>
export function tryCreateMasonryLayout<ID extends StableID>(domain: Sequence<ID>, extents: ExtentIndex, input: MasonryLayoutInput): VirtualResult<MasonryLayoutState<ID>>
export function tryCreateMasonryLayout<ID extends StableID>(domain: Sequence<ID>, extents: ExtentIndex, input: MasonryLayoutInput): VirtualResult<MasonryLayoutState<ID>> {
  if (domain.size !== extents.size) return fail('construction', 'virtual-layout-domain-mismatch', 'Masonry domain and extent index must have the same size.', { domainSize: domain.size, extentSize: extents.size })
  const geometry = normalizeGeometry(input)
  if (!geometry.ok) return geometry
  return ok(createState({ domain, extents, ...geometry.value, generation: 0 }))
}

export function snapshotMasonryLayout<ID extends StableID>(state: MasonryLayoutState<ID, 'repack'>): MasonryLayoutSnapshot<ID>
export function snapshotMasonryLayout<ID extends StableID>(state: MasonryLayoutState<ID, 'preserve-lanes'>): MasonryLayoutSnapshotV2<ID>
export function snapshotMasonryLayout<ID extends StableID>(state: MasonryLayoutState<ID>): MasonryLayoutSnapshotData<ID>
export function snapshotMasonryLayout<ID extends StableID>(state: MasonryLayoutState<ID>): MasonryLayoutSnapshotData<ID> {
  const extents = state.extents.slice(0, state.extents.size)
  if (extents === null)
    throw new Error('Internal invariant breach: masonry extent range is invalid.')
  const snapshot = {
    schemaVersion: 1,
    kind: 'masonry',
    ids: Object.freeze([...state.domain.ids]),
    sequenceMaxItems: state.domain.maxItems,
    sequenceMaxIDCodeUnits: state.domain.maxIDCodeUnits,
    extents,
    extentMaxItems: state.extents.maxItems,
    axis: state.axis,
    flow: state.flow,
    laneCount: state.laneCount,
    laneExtent: state.laneExtent,
    laneGap: state.laneGap,
    itemGap: state.itemGap,
    placementPolicy: state.placementPolicy,
    maxLanes: state.maxLanes,
    generation: state.generation,
  } as const
  if (state.measurementPolicy === 'repack') return Object.freeze(snapshot)
  const data = masonryInternals<MasonryInternals<ID>>(state)
  const assignments = data?.kind === 'indexed' && data.assignments !== null
    ? Object.freeze(Array.from({ length: state.domain.size }, (_, index) => masonryLaneAt(data, index)))
    : null
  return Object.freeze({ ...snapshot, schemaVersion: 2, measurementPolicy: 'preserve-lanes', assignments })
}

export function restoreMasonryLayout<ID extends StableID>(snapshot: MasonryLayoutSnapshot<ID>): MasonryLayoutState<ID, 'repack'>
export function restoreMasonryLayout<ID extends StableID>(snapshot: MasonryLayoutSnapshotV2<ID>): MasonryLayoutState<ID, 'preserve-lanes'>
export function restoreMasonryLayout<ID extends StableID>(snapshot: MasonryLayoutSnapshotData<ID>): MasonryLayoutState<ID>
export function restoreMasonryLayout<ID extends StableID>(
  snapshot: MasonryLayoutSnapshotData<ID>,
): MasonryLayoutState<ID> {
  return unwrap(tryRestoreMasonryLayout(snapshot))
}

export function tryRestoreMasonryLayout<ID extends StableID>(
  snapshot: MasonryLayoutSnapshotData<ID>,
): VirtualResult<MasonryLayoutState<ID>> {
  if (!validSnapshotHeader(snapshot)) return snapshotFailure()
  const domain = tryCreateSequence(snapshot.ids, {
    maxItems: snapshot.sequenceMaxItems,
    maxIDCodeUnits: snapshot.sequenceMaxIDCodeUnits,
  })
  if (!domain.ok) return domain
  const uniform = uniformSnapshotExtent(snapshot.extents)
  const extents = uniform === undefined
    ? tryCreateExtentIndex(snapshot.extents, { maxItems: snapshot.extentMaxItems })
    : tryCreateUniformExtentIndex(snapshot.extents.length, uniform, { maxItems: snapshot.extentMaxItems })
  if (!extents.ok) return extents
  if (domain.value.size !== extents.value.size) return snapshotFailure()
  const geometry = normalizeGeometry({
    ...snapshot, measurementPolicy: snapshot.schemaVersion === 2 ? 'preserve-lanes' : 'repack',
  })
  if (!geometry.ok) return geometry
  const state = { domain: domain.value, extents: extents.value, ...geometry.value, generation: snapshot.generation }
  if (snapshot.schemaVersion === 1) return ok(createState(state))
  if (snapshot.assignments === null) {
    const uniformValue = uniformNumericExtent(extents.value)
    return ok(uniformValue === null
      ? createState(state, undefined, buildIndexed(state, (index) => index % state.laneCount, true))
      : createState(state, undefined, uniformInternals(state, uniformValue)))
  }
  const assignments = snapshot.assignments
  if (!Array.isArray(assignments) || assignments.length !== state.domain.size) return snapshotFailure()
  const canonical = new Array<number>(state.domain.size)
  for (let index = 0; index < canonical.length; index += 1) {
    const lane = assignments[index]!
    if (!safeAtLeast(lane, 0) || lane >= state.laneCount) return snapshotFailure()
    canonical[index] = lane
  }
  return ok(createState(state, undefined, buildIndexed(state, (index) => canonical[index]!)))
}

export function queryMasonryLayout<ID extends StableID>(state: MasonryLayoutState<ID>, input: VirtualQueryInput): MasonryLayoutPlan<ID> {
  return unwrap(tryQueryMasonryLayout(state, input))
}

export function tryQueryMasonryLayout<ID extends StableID>(state: MasonryLayoutState<ID>, input: VirtualQueryInput): VirtualResult<MasonryLayoutPlan<ID>> {
  const normalized = normalizeQuery(input)
  if (!normalized.ok) return normalized
  const data = getInternals(state)
  if (!data.ok) return data
  const prefetch = prepareVirtualPrefetch(normalized.value)
  const renderMain = mainBounds(state, normalized.value.renderBounds, data.value.contentMain)
  const laneRange = visibleLanes(state, normalized.value.renderBounds)
  const { viewport, overscan } = normalized.value
  if (input.measurementRepair !== undefined) {
    const lanes = laneRange.end - laneRange.start
    const repair = measurementPrefetch(input.measurementRepair, viewport, overscan,
      state.axis === 'horizontal' ? lanes : 0, state.axis === 'vertical' ? lanes : 0)
    if (repair !== undefined) return tryQueryMasonryLayout(state, { viewport, overscan, prefetch: repair })
  }
  const base = normalized.value.prefetch?.baseBounds
  const baseLanes = base === undefined ? null : visibleLanes(state, base)
  const baseMain = base === undefined ? null : mainBounds(state, base, data.value.contentMain)
  const placements: MasonryPlacement<ID>[] = []
  const append = (logical: LogicalPlacement<ID>, outsideBase = false): boolean => {
    const rect = placementRect(state, data.value.contentMain, logical)
    if (!placedIn(rect, normalized.value.renderBounds)) return true
    if (prefetch?.(rect, outsideBase) === false) return false
    placements.push(Object.freeze({
      id: logical.id, index: logical.index, lane: logical.lane, rect,
      visible: !outsideBase && placedIn(rect, normalized.value.viewport),
    }))
    return true
  }
  for (let laneIndex = laneRange.start; laneIndex < laneRange.end; laneIndex += 1) {
    if (data.value.kind === 'indexed') {
      const complete = visitMasonryLane(data.value, laneIndex, renderMain.start, renderMain.end,
        (placement, outsideBase) => append({ ...placement, id: state.domain.at(placement.index)! }, outsideBase),
        baseLanes === null ? undefined : {
          base: laneIndex >= baseLanes.start && laneIndex < baseLanes.end ? baseMain : null,
          maxItems: normalized.value.prefetch!.maxItems,
        })
      if (!complete) return tryQueryMasonryLayout(state, { viewport, overscan })
      continue
    }
    if (data.value.extent !== null) {
      const stride = data.value.extent + state.itemGap
      const length = Math.ceil((state.domain.size - laneIndex) / state.laneCount)
      const start = stride === 0
        ? length
        : Math.min(length, Math.max(0, Math.floor((renderMain.start - data.value.extent) / stride) + 1))
      for (let row = start; row < length && row * stride < renderMain.end; row += 1) {
        const logical = uniformPlacement(state, data.value, row * state.laneCount + laneIndex)
        if (logical === undefined) continue
        if (!append(logical)) return tryQueryMasonryLayout(state, { viewport, overscan })
      }
      continue
    }
    const lane = data.value.lanes[laneIndex]!
    const start = firstEndingAfter(lane, renderMain.start)
    for (let index = start; index < lane.length && lane[index]!.start < renderMain.end; index += 1) {
      const logical = lane[index]!
      if (!append(logical)) return tryQueryMasonryLayout(state, { viewport, overscan })
    }
  }
  placements.sort((left, right) => left.index - right.index)
  const frozen = Object.freeze(placements)
  return ok(Object.freeze({
    generation: state.generation,
    contentSize: contentSize(state, data.value.contentMain),
    viewport: normalized.value.viewport,
    renderBounds: normalized.value.renderBounds,
    placements: frozen,
    anchor: anchorForPlan(normalized.value.viewport, frozen),
  }))
}

export function applyMasonryMeasurements<ID extends StableID>(state: MasonryLayoutState<ID>, batch: VirtualMeasurementBatch<MasonryMeasurement, ID>): VirtualLayoutMutation<MasonryLayoutState<ID>> {
  return unwrap(tryApplyMasonryMeasurements(state, batch))
}

export function tryApplyMasonryMeasurements<ID extends StableID>(state: MasonryLayoutState<ID>, batch: VirtualMeasurementBatch<MasonryMeasurement, ID>): VirtualResult<VirtualLayoutMutation<MasonryLayoutState<ID>>> {
  return asTransitionRejection(measureMasonry(state, batch))
}

function measureMasonry<ID extends StableID>(state: MasonryLayoutState<ID>, batch: VirtualMeasurementBatch<MasonryMeasurement, ID>): VirtualResult<VirtualLayoutMutation<MasonryLayoutState<ID>>> {
  const refused = measurementBatchFailure(batch, state.generation)
  if (refused !== null) return refused
  const inputMeasurements = batch.measurements
  if (inputMeasurements.length === 0) return noOp(state)
  const measurements: MasonryMeasurement[] = []
  for (const measurement of inputMeasurements) {
    try {
      measurements.push(Object.freeze({ index: measurement.index, extent: measurement.extent }))
    } catch {
      return fail('transition-rejection', 'extent-index-update-invalid', 'Masonry measurement properties must be readable.')
    }
  }
  const anchor = batch.anchor
  const updated = state.extents.update(measurements as readonly ExtentUpdate[])
  if (!updated.ok) return updated
  if (updated.value === state.extents) return noOp(state)
  const generation = nextGeneration(state.generation)
  if (!generation.ok) return generation
  const before = anchorRect(state, anchor)
  const data = getInternals(state)
  if (!data.ok) return data
  const nextState = { ...state, extents: updated.value, generation: generation.value }
  const { changes, shrink } = changedSizes(state.extents, updated.value, measurements)
  let next: MasonryLayoutState<ID>
  if (changes.size === 0) {
    next = createState(nextState, undefined, data.value)
  } else if (usesLaneIndexes(state)) {
    const current = data.value.kind === 'uniform'
      ? uniformMasonryLanes(state.domain.size, state.laneCount, state.itemGap, data.value.extent)
      : data.value as MasonryLanes
    next = createState(nextState, undefined, updateMasonryLanes(current, changes))
  } else {
    let first = state.domain.size
    for (const index of changes.keys()) first = Math.min(first, index)
    next = createState(nextState, { previous: data.value, recomputeStart: first })
  }
  const measurementRepair = shrink === undefined ? undefined
    : Object.freeze({ [state.axis === 'vertical' ? 'y' : 'x']: Object.freeze(shrink) })
  return ok(Object.freeze({ state: next, scrollDelta: anchorDelta(before, anchorRect(next, anchor)),
    ...(measurementRepair === undefined ? {} : { measurementRepair }) }))
}

export function applyMasonryMutation<ID extends StableID>(state: MasonryLayoutState<ID>, mutation: MasonryMutation<ID>, anchor: VirtualAnchor<ID> | null = null): VirtualLayoutMutation<MasonryLayoutState<ID>> {
  return unwrap(tryApplyMasonryMutation(state, mutation, anchor))
}

export function tryApplyMasonryMutation<ID extends StableID>(state: MasonryLayoutState<ID>, mutation: MasonryMutation<ID>, anchor: VirtualAnchor<ID> | null = null): VirtualResult<VirtualLayoutMutation<MasonryLayoutState<ID>>> {
  return asTransitionRejection(mutateMasonry(state, mutation, anchor))
}

function mutateMasonry<ID extends StableID>(state: MasonryLayoutState<ID>, mutation: MasonryMutation<ID>, anchor: VirtualAnchor<ID> | null): VirtualResult<VirtualLayoutMutation<MasonryLayoutState<ID>>> {
  if (!isRecord(mutation) || (mutation.type !== 'items' && mutation.type !== 'geometry'
    && mutation.type !== 'repack' && mutation.type !== 'replace-extents')
    || (mutation.type === 'items' && (!isSequencePatch(mutation.patch)
      || (mutation.insertedExtents !== undefined && !Array.isArray(mutation.insertedExtents))))
    || (mutation.type === 'replace-extents' && !isRecord(mutation.extents))) {
    return fail('transition-rejection', 'virtual-layout-mutation-invalid', 'Masonry mutation type is unsupported.', { mutation })
  }
  let partial: Omit<MasonryLayoutStateData<ID>, 'generation'>
  let recomputeStart: number | null = null
  let preserveAssignments = false
  if (mutation.type === 'items') {
    const inserted = mutation.insertedExtents ?? []
    if (mutation.patch.type === 'splice' && inserted.length !== mutation.patch.inserted.length) return fail('transition-rejection', 'virtual-layout-inserted-extents-mismatch', 'Every inserted identity requires one extent.')
    if (mutation.patch.type === 'move' && inserted.length !== 0) return fail('transition-rejection', 'virtual-layout-inserted-extents-mismatch', 'Move patches cannot insert extents.')
    const domain = tryApplySequencePatch(state.domain, mutation.patch)
    if (!domain.ok) return domain
    if (domain.value === state.domain && inserted.length === 0) return noOp(state)
    const extents = mutation.patch.type === 'splice'
      ? state.extents.splice(mutation.patch.index, mutation.patch.deleteCount, inserted)
      : state.extents.move(mutation.patch.from, mutation.patch.to, mutation.patch.count)
    if (!extents.ok) return extents
    partial = { ...state, domain: domain.value, extents: extents.value }
    recomputeStart = mutation.patch.type === 'splice'
      ? mutation.patch.index
      : Math.min(mutation.patch.from, mutation.patch.to)
    preserveAssignments = state.measurementPolicy === 'preserve-lanes'
  } else if (mutation.type === 'geometry') {
    const geometry = normalizeGeometry(mutation, state)
    if (!geometry.ok) return geometry
    const value = geometry.value
    const extents = mutation.invalidateMeasurements ? invalidateExactExtents(state.extents) : state.extents
    const packingChanged = value.laneCount !== state.laneCount
      || value.placementPolicy !== state.placementPolicy
    if (!packingChanged
      && extents === state.extents
      && value.itemGap === state.itemGap
      && value.axis === state.axis
      && value.flow === state.flow
      && value.laneExtent === state.laneExtent
      && value.laneGap === state.laneGap) {
      return noOp(state)
    }
    partial = { domain: state.domain, extents, ...value }
    if (!packingChanged && value.itemGap === state.itemGap) recomputeStart = -1
    preserveAssignments = !packingChanged && state.measurementPolicy === 'preserve-lanes'
  } else if (mutation.type === 'replace-extents') {
    const extents = mutation.extents
    if (extents.size !== state.domain.size || extents.maxItems !== state.extents.maxItems || !Number.isFinite(extents.totalExtent)) {
      return fail('transition-rejection', 'virtual-layout-domain-mismatch', 'Replacement Masonry extents must match the domain and have a finite total.')
    }
    if (extents === state.extents) return noOp(state)
    partial = { ...state, extents }
    preserveAssignments = state.measurementPolicy === 'preserve-lanes'
  } else {
    partial = state
  }
  const before = anchorRect(state, anchor)
  const generation = nextGeneration(state.generation)
  if (!generation.ok) return generation
  const data = recomputeStart === null && !preserveAssignments ? null : getInternals(state)
  if (data !== null && !data.ok) return data
  const nextState = { ...partial, generation: generation.value }
  let next: MasonryLayoutState<ID>
  if (data !== null && preserveAssignments && recomputeStart !== -1) {
    if (mutation.type === 'items' && data.value.kind !== 'packed') {
      next = createState(nextState, undefined, spliceAssignedLanes(state, nextState, data.value, mutation.patch))
    } else if (mutation.type === 'replace-extents' && (data.value.kind === 'uniform'
      || (data.value.kind === 'indexed' && data.value.assignments === null))) {
      // All assignments are still arithmetic, so a uniform replacement needs no lane rebuild.
      next = uniformNumericExtent(nextState.extents) !== null ? createState(nextState)
        : createState(nextState, undefined, buildIndexed(nextState, (index) => index % nextState.laneCount, true))
    } else {
      // Size and gap changes keep the domain, so every card keeps its lane.
      const lanes = data.value
      next = createState(nextState, undefined, buildIndexed(nextState, (index) =>
        lanes.kind === 'indexed' ? masonryLaneAt(lanes, index) : index % nextState.laneCount))
    }
  } else {
    next = createState(nextState, data === null ? undefined : {
      previous: data.value,
      recomputeStart: Math.min(recomputeStart ?? 0, partial.domain.size),
    })
  }
  if (mutation.type === 'replace-extents') {
    const layout = getInternals(next)
    if (!layout.ok) return layout
    if (!Number.isFinite(layout.value.contentMain)) {
      return fail('transition-rejection', 'virtual-layout-geometry-invalid', 'Masonry replacement extents and gaps must compose to a finite main size.')
    }
  }
  return ok(Object.freeze({ state: next, scrollDelta: anchorDelta(before, anchorRect(next, anchor)) }))
}

export function masonryScrollTarget<ID extends StableID>(state: MasonryLayoutState<ID>, id: ID, viewport: VirtualRect, alignment: VirtualScrollAlignment = 'nearest'): VirtualPoint {
  return unwrap(tryMasonryScrollTarget(state, id, viewport, alignment))
}

export function tryMasonryScrollTarget<ID extends StableID>(state: MasonryLayoutState<ID>, id: ID, viewport: VirtualRect, alignment: VirtualScrollAlignment = 'nearest'): VirtualResult<VirtualPoint> {
  const from = scrollTargetViewport(viewport, alignment)
  if (!from.ok) return from
  const canonicalViewport = from.value
  const data = getInternals(state)
  if (!data.ok) return data
  const index = state.domain.indexOf(id)
  const logical = index === null ? undefined : logicalAt(state, data.value, index)
  if (logical === undefined) return fail('transition-rejection', 'virtual-layout-scroll-target-invalid', 'Scroll target must exist in the masonry domain.', { id })
  const rect = placementRect(state, data.value.contentMain, logical)
  const size = contentSize(state, data.value.contentMain)
  return ok(Object.freeze(state.axis === 'vertical'
    ? { x: canonicalViewport.x, y: alignedScrollOffset(rect.y, rect.height, canonicalViewport.y, canonicalViewport.height, size.height, alignment) }
    : { x: alignedScrollOffset(rect.x, rect.width, canonicalViewport.x, canonicalViewport.width, size.width, alignment), y: canonicalViewport.y }))
}

export function masonryRectAt<ID extends StableID>(state: MasonryLayoutState<ID>, id: ID): VirtualRect | null {
  const data = masonryInternals<MasonryInternals<ID>>(state)
  const index = state.domain.indexOf(id)
  const logical = index === null || data === undefined ? undefined : logicalAt(state, data, index)
  return logical === undefined || data === undefined ? null : placementRect(state, data.contentMain, logical)
}

function logicalAt<ID extends StableID>(state: MasonryLayoutState<ID>, data: MasonryInternals<ID>, index: number): LogicalPlacement<ID> | undefined {
  if (data.kind === 'uniform') return uniformPlacement(state, data, index)
  if (data.kind === 'packed') return data.placements[index]
  return { ...indexedMasonryPlacement(data, index), id: state.domain.at(index)! }
}

function createState<ID extends StableID>(state: MasonryLayoutStateData<ID>, reuse?: MasonryReuse<ID>, internals?: MasonryInternals<ID>): MasonryLayoutState<ID> {
  Object.defineProperty(state, masonryLayoutStateBrand, { value: true })
  const frozen = Object.freeze(state) as MasonryLayoutState<ID>
  registerMasonryInternals(frozen, internals ?? buildInternals(frozen, reuse))
  return frozen
}

function buildInternals<ID extends StableID>(
  state: MasonryLayoutState<ID>,
  reuse?: MasonryReuse<ID>,
): MasonryInternals<ID> {
  if (reuse?.recomputeStart === -1) return reuse.previous
  const uniform = uniformNumericExtent(state.extents)
  if (uniform !== null) return uniformInternals(state, uniform)
  if (usesLaneIndexes(state)) {
    if (state.placementPolicy === 'round-robin') return buildIndexed(state, (index) => index % state.laneCount, true)
    return buildGreedyIndexes(state)
  }
  const reusable = reuse?.previous.kind === 'packed' ? reuse.previous : undefined
  const laneEnds = Array<number>(state.laneCount).fill(0)
  const lanes = Array.from({ length: state.laneCount }, () => [] as LogicalPlacement<ID>[])
  const recomputeStart = reusable === undefined
    ? 0
    : Math.min(Math.max(0, reuse!.recomputeStart), state.domain.size)
  const placements: LogicalPlacement<ID>[] = reusable === undefined
    ? []
    : reusable.placements.slice(0, recomputeStart) as LogicalPlacement<ID>[]
  if (reusable !== undefined && recomputeStart > 0) {
    for (let lane = 0; lane < state.laneCount; lane += 1) {
      const previous = reusable.lanes[lane] ?? []
      const end = firstIndexAtOrAfter(previous, recomputeStart)
      const prefix = previous.slice(0, end) as LogicalPlacement<ID>[]
      lanes[lane] = prefix
      const last = prefix[prefix.length - 1]
      if (last !== undefined) laneEnds[lane] = last.start + last.extent + state.itemGap
    }
  }
  const heap = state.placementPolicy === 'shortest' && state.laneCount > 16
    ? Array.from({ length: state.laneCount }, (_, lane) => ({ lane, end: laneEnds[lane]! })).sort(compareLane)
    : null
  const extents = state.extents.slice(recomputeStart, state.extents.size)
  if (extents === null) throw new Error('Internal invariant breach: masonry extent range is invalid.')
  for (let index = recomputeStart; index < state.domain.size; index += 1) {
    const id = state.domain.at(index)!
    const extent = extentValue(extents[index - recomputeStart]!)
    const lane = state.placementPolicy === 'round-robin' ? index % state.laneCount : heap === null ? shortestLane(laneEnds) : heap[0]!.lane
    const start = laneEnds[lane]!
    const placement = { id, index, lane, start, extent }
    placements.push(placement)
    lanes[lane]!.push(placement)
    laneEnds[lane] = start + extent + state.itemGap
    if (heap !== null) {
      heap[0] = { lane, end: laneEnds[lane]! }
      restoreHeap(heap)
    }
  }
  let contentMain = 0
  for (const end of laneEnds) contentMain = Math.max(contentMain, end === 0 ? 0 : end - state.itemGap)
  // The arrays never leave this owner and are only read or prefix-copied by the next repair.
  // They stay unfrozen because engines copy a slice of a frozen array on a much slower path.
  return Object.freeze({
    kind: 'packed',
    extent: null,
    placements,
    lanes,
    contentMain,
    recomputeStart,
  })
}

function usesLaneIndexes(state: Pick<MasonryLayoutState, 'placementPolicy' | 'measurementPolicy'>): boolean {
  return state.measurementPolicy === 'preserve-lanes' || state.placementPolicy === 'round-robin'
}

function uniformNumericExtent(extents: ExtentIndex): number | null {
  return (extents as ExtentIndex & { readonly [uniformExtentMetadata]?: number | null })[uniformExtentMetadata] ?? null
}

function uniformInternals(state: Pick<MasonryLayoutState, 'domain' | 'laneCount' | 'itemGap'>, extent: number): UniformMasonryInternals {
  const rows = Math.ceil(state.domain.size / state.laneCount)
  return {
    kind: 'uniform', extent, recomputeStart: 0,
    contentMain: rows === 0 ? 0 : rows * extent + (rows - 1) * state.itemGap,
  }
}

function buildIndexed(
  state: Pick<MasonryLayoutState, 'extents' | 'laneCount' | 'itemGap'>,
  laneFor: (index: number) => number,
  modulo = false,
): MasonryLanes {
  const indexes = Array.from({ length: state.laneCount }, () => [] as number[])
  for (let index = 0; index < state.extents.size; index += 1) indexes[laneFor(index)]!.push(index)
  return createMasonryLanes(indexes, state.extents, state.itemGap, modulo)
}

function buildGreedyIndexes(state: MasonryLayoutState): MasonryLanes {
  const chooseLane = shortestIndexes(Array<number>(state.laneCount).fill(0), state.itemGap)
  const sizes = state.extents.slice(0, state.extents.size)!
  return buildIndexed(state, (index) => chooseLane(extentValue(sizes[index]!)))
}

/**
 * Item patches keep every surviving card in its lane: a re-inserted identity keeps its prior lane and a
 * new card takes the lane the placement policy picks in index order after every kept card is counted.
 * A move is a removal followed by the re-insertion of the same cards.
 */
function spliceAssignedLanes<ID extends StableID>(
  previous: MasonryLayoutState<ID>,
  state: MasonryLayoutStateData<ID>,
  data: MasonryLanes | UniformMasonryInternals,
  patch: SequencePatch<ID>,
): MasonryLanes {
  const lanes = data.kind === 'uniform'
    ? uniformMasonryLanes(previous.domain.size, previous.laneCount, previous.itemGap, data.extent)
    : data
  const choose: MasonryLaneChooser = (ends) => state.placementPolicy === 'round-robin'
    ? (_extent, index) => index % state.laneCount
    : shortestIndexes(ends, state.itemGap)
  const values = (start: number, count: number): number[] => state.extents.slice(start, start + count)!.map(extentValue)
  if (patch.type !== 'move') {
    return spliceMasonryLanes(lanes, {
      start: patch.index,
      deleteCount: patch.deleteCount,
      lanes: patch.inserted.map((id) => {
        const prior = previous.domain.indexOf(id)
        return prior === null ? null : masonryLaneAt(lanes, prior)
      }),
      values: values(patch.index, patch.inserted.length),
    }, choose)
  }
  const moved = Array.from({ length: patch.count }, (_, offset) => masonryLaneAt(lanes, patch.from + offset))
  const removed = spliceMasonryLanes(lanes, { start: patch.from, deleteCount: patch.count, lanes: [], values: [] }, choose)
  const restored = spliceMasonryLanes(removed, { start: patch.to, deleteCount: 0, lanes: moved, values: values(patch.to, patch.count) }, choose)
  return { ...restored, indexedItems: removed.indexedItems! + restored.indexedItems! }
}

function shortestIndexes(ends: number[], gap: number): (extent: number) => number {
  if (ends.length <= 16) {
    return (extent) => {
      const lane = shortestLane(ends)
      ends[lane] = ends[lane]! + extent + gap
      return lane
    }
  }
  const heap = ends.map((end, lane) => ({ end, lane })).sort(compareLane)
  return (extent) => {
    const first = heap[0]!
    first.end = first.end + extent + gap
    restoreHeap(heap)
    return first.lane
  }
}

function uniformPlacement<ID extends StableID>(
  state: MasonryLayoutState<ID>,
  data: UniformMasonryInternals,
  index: number,
): LogicalPlacement<ID> | undefined {
  const id = state.domain.at(index)
  if (id === null) return undefined
  const lane = index % state.laneCount
  return {
    id,
    index,
    lane,
    start: Math.floor(index / state.laneCount) * (data.extent + state.itemGap),
    extent: data.extent,
  }
}

function firstIndexAtOrAfter<ID extends StableID>(lane: readonly LogicalPlacement<ID>[], itemIndex: number): number {
  let low = 0
  let high = lane.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (lane[middle]!.index < itemIndex) low = middle + 1
    else high = middle
  }
  return low
}

function changedSizes(
  previousIndex: ExtentIndex,
  nextIndex: ExtentIndex,
  measurements: readonly MasonryMeasurement[],
): { readonly changes: ReadonlyMap<number, number>; readonly shrink: VirtualMeasurementShrink | undefined } {
  const changes = new Map<number, number>()
  let shrink: VirtualMeasurementShrink | undefined
  for (const measurement of measurements) {
    const previous = previousIndex.extentAt(measurement.index)
    const next = nextIndex.extentAt(measurement.index)
    if (previous === null || next === null) continue
    const before = extentValue(previous)
    const after = extentValue(next)
    if (before === after) continue
    changes.set(measurement.index, after)
    shrink = largestMeasurementShrink(shrink, before, after)
  }
  return { changes, shrink }
}

function normalizeGeometry(
  input: Readonly<Partial<MasonryLayoutInput>>,
  fallback?: MasonryLayoutInput,
): VirtualResult<Omit<MasonryLayoutStateData, 'domain' | 'extents' | 'generation'>> {
  const axis = input.axis ?? fallback?.axis ?? 'vertical'
  const flow = input.flow ?? fallback?.flow ?? 'forward'
  const laneCount = input.laneCount ?? fallback?.laneCount ?? 0
  const laneExtent = input.laneExtent ?? fallback?.laneExtent ?? Number.NaN
  const laneGap = input.laneGap ?? fallback?.laneGap ?? 0
  const itemGap = input.itemGap ?? fallback?.itemGap ?? 0
  const placementPolicy = input.placementPolicy ?? fallback?.placementPolicy ?? 'shortest'
  const measurementPolicy = input.measurementPolicy ?? fallback?.measurementPolicy ?? 'repack'
  const maxLanes = input.maxLanes ?? fallback?.maxLanes ?? 4_096
  if (!safeAtLeast(maxLanes, 1)) return fail('construction', 'invalid-max-items', 'maxLanes must be a positive safe integer.', { maxLanes })
  if (laneCount > maxLanes) return fail('resource-rejection', 'item-ceiling-exceeded', 'Masonry lane count exceeds maxLanes.', { laneCount, maxLanes })
  if ((axis !== 'vertical' && axis !== 'horizontal') || (flow !== 'forward' && flow !== 'reverse')
    || !safeAtLeast(laneCount, 1) || !Number.isFinite(laneExtent) || laneExtent <= 0
    || !finiteNonNegative(laneGap) || !finiteNonNegative(itemGap)
    || (placementPolicy !== 'shortest' && placementPolicy !== 'round-robin')
    || (measurementPolicy !== 'repack' && measurementPolicy !== 'preserve-lanes')) {
    return fail('construction', 'virtual-layout-geometry-invalid', 'Masonry axis, flow, lanes, gaps, and placement policy are invalid.')
  }
  return ok(Object.freeze({ axis, flow, laneCount, laneExtent, laneGap, itemGap, placementPolicy, measurementPolicy, maxLanes }))
}

function placementRect<ID extends StableID>(state: MasonryLayoutState<ID>, contentMain: number, placement: LogicalPlacement<ID>): VirtualRect {
  const main = state.flow === 'forward' ? placement.start : contentMain - placement.start - placement.extent
  const cross = placement.lane * (state.laneExtent + state.laneGap)
  return Object.freeze(state.axis === 'vertical'
    ? { x: cross, y: main, width: state.laneExtent, height: placement.extent }
    : { x: main, y: cross, width: placement.extent, height: state.laneExtent })
}

function mainBounds<ID extends StableID>(state: MasonryLayoutState<ID>, rect: VirtualRect, contentMain: number): { readonly start: number; readonly end: number } {
  const start = state.axis === 'vertical' ? rect.y : rect.x
  const end = start + (state.axis === 'vertical' ? rect.height : rect.width)
  return state.flow === 'forward' ? { start, end } : { start: Math.max(0, contentMain - end), end: Math.max(0, contentMain - start) }
}

function visibleLanes<ID extends StableID>(state: MasonryLayoutState<ID>, rect: VirtualRect): { readonly start: number; readonly end: number } {
  const crossStart = state.axis === 'vertical' ? rect.x : rect.y
  const crossEnd = crossStart + (state.axis === 'vertical' ? rect.width : rect.height)
  const stride = state.laneExtent + state.laneGap
  const start = Math.min(state.laneCount, Math.max(0, Math.floor(crossStart / stride)))
  const end = Math.min(state.laneCount, Math.max(start, Math.ceil((crossEnd + state.laneGap) / stride)))
  return { start, end }
}

function firstEndingAfter<ID extends StableID>(lane: readonly LogicalPlacement<ID>[], offset: number): number {
  let low = 0
  let high = lane.length
  while (low < high) {
    const middle = (low + high) >>> 1
    const placement = lane[middle]!
    const end = placement.start + placement.extent
    if (end < offset || (end === offset && placement.extent > 0)) low = middle + 1
    else high = middle
  }
  return low
}

// Lane ends that are mathematically equal can differ by rounding error, because a full build adds the cards in
// order while a splice subtracts the removed extents from the lane total. Ties are decided on a power-of-two grid
// (about a millionth of a pixel), so both paths pick the same lane.
const laneEndGrid = 1_048_576
const endKey = (end: number): number => Math.round(end * laneEndGrid)

function shortestLane(laneEnds: readonly number[]): number {
  let selected = 0
  let shortest = endKey(laneEnds[0]!)
  for (let lane = 1; lane < laneEnds.length; lane += 1) {
    const key = endKey(laneEnds[lane]!)
    if (key < shortest) {
      selected = lane
      shortest = key
    }
  }
  return selected
}

function restoreHeap(heap: { lane: number; end: number }[]): void {
  let index = 0
  while (true) {
    const left = index * 2 + 1
    if (left >= heap.length) return
    const right = left + 1
    let child = right < heap.length && compareLane(heap[right]!, heap[left]!) < 0 ? right : left
    if (compareLane(heap[index]!, heap[child]!) <= 0) return;
    [heap[index], heap[child]] = [heap[child]!, heap[index]!]
    index = child
  }
}

function compareLane(left: { lane: number; end: number }, right: { lane: number; end: number }): number { return endKey(left.end) - endKey(right.end) || left.lane - right.lane }

function anchorRect<ID extends StableID>(state: MasonryLayoutState<ID>, anchor: VirtualAnchor<ID> | null | undefined): VirtualRect | null {
  return anchor == null ? null : masonryRectAt(state, anchor.id)
}

function contentSize<ID extends StableID>(state: MasonryLayoutState<ID>, contentMain: number): { readonly width: number; readonly height: number } {
  const cross = state.laneCount * state.laneExtent + Math.max(0, state.laneCount - 1) * state.laneGap
  return Object.freeze(state.axis === 'vertical' ? { width: cross, height: contentMain } : { width: contentMain, height: cross })
}

function getInternals<ID extends StableID>(state: MasonryLayoutState<ID>): VirtualResult<MasonryInternals<ID>> {
  const value = masonryInternals<MasonryInternals<ID>>(state)
  return value === undefined ? fail('construction', 'virtual-layout-domain-mismatch', 'Masonry state must be created by createMasonryLayout().') : ok(value as MasonryInternals<ID>)
}

function validSnapshotHeader<ID extends StableID>(snapshot: MasonryLayoutSnapshotData<ID>): boolean {
  return snapshot !== null
    && typeof snapshot === 'object'
    && (snapshot.schemaVersion === 1 || (snapshot.schemaVersion === 2 && snapshot.measurementPolicy === 'preserve-lanes'))
    && snapshot.kind === 'masonry'
    && Array.isArray(snapshot.ids)
    && Array.isArray(snapshot.extents)
    && safeAtLeast(snapshot.sequenceMaxItems, snapshot.ids.length)
    && safeAtLeast(snapshot.sequenceMaxIDCodeUnits, 1)
    && safeAtLeast(snapshot.generation, 0)
    && safeAtLeast(snapshot.extentMaxItems, snapshot.extents.length)
}

function uniformSnapshotExtent(extents: readonly Extent[]): Extent | undefined {
  const first = extents[0]
  if (first === undefined) return undefined
  for (let index = 1; index < extents.length; index += 1) {
    const extent = extents[index]!
    if (first.kind !== extent.kind || extentValue(first) !== extentValue(extent)) return undefined
  }
  return first
}
function snapshotFailure<T>(): VirtualResult<T> { return fail('construction', 'virtual-layout-snapshot-invalid', 'Masonry layout snapshot is invalid.') }

function anchorDelta(before: VirtualRect | null, after: VirtualRect | null): VirtualPoint { return before === null || after === null ? ZERO_POINT : pointDelta(before, after) }
function nextGeneration(generation: number): VirtualResult<number> { return generation === Number.MAX_SAFE_INTEGER ? fail('resource-rejection', 'virtual-layout-generation-exhausted', 'Layout generation reached the safe-integer ceiling.') : ok(generation + 1) }
function safeAtLeast(value: number, minimum: number): boolean { return Number.isSafeInteger(value) && value >= minimum }
function finiteNonNegative(value: number): boolean { return Number.isFinite(value) && value >= 0 }
