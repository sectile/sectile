import type { StableID } from '@sectile/core'
import type { VirtualErrorCode, VirtualResult } from '../../error.js'
import { asTransitionRejection, unwrap } from '@sectile/core/result'
import {
  tryApplySequencePatch,
  tryCreateSequence,
  type Sequence,
  type SequencePatch,
} from '@sectile/core/sequence'
import { invalidateExactExtents, tryCreateExtentIndex, tryCreateUniformExtentIndex, type Extent, type ExtentIndex, type ExtentUpdate } from '../../indexes/extent-index.js'
import { fail, holdsSame, isRecord, isRecordList, isSequencePatch, measurementBatchFailure, noOp, ok } from '../../foundation.js'
import {
  buildRegionTree, gridInternals as internals, queryRows, sameGridRegion, trackGridPrefetchFits,
  type DenseGridInternals, type GridInternals, type GridRegion, type IndexedRegion,
} from './region-index.js'
import { findRegionOverlap } from './region-overlap.js'
import { extentValue, isFiniteTrackContentExtent, trackContentExtent, trackRange, trackSpan, type TrackRange } from '../track.js'
import type { LinearFlow } from '../track.js'
import {
  alignedScrollOffset, anchorForPlan, normalizeQuery, pointDelta, placedIn, scrollTargetViewport, ZERO_POINT,
  type VirtualAnchor, type VirtualLayoutMutation, type VirtualLayoutPlan, type VirtualLayoutStrategy,
  type VirtualMeasurementBatch, type VirtualPlacement, type VirtualPoint, type VirtualQueryInput,
  type VirtualIndexedView, type VirtualMeasurementShrink, type VirtualRect, type VirtualScrollAlignment,
} from '../layout.js'
import { largestMeasurementShrink, measurementPrefetch, prepareVirtualPrefetch } from '../prefetch.js'

interface GridPrefetch {
  readonly rows: TrackRange
  readonly columns: TrackRange
  readonly admit: NonNullable<ReturnType<typeof prepareVirtualPrefetch>>
}

export type { GridRegion } from './region-index.js'

const trackGridLayoutStateBrand: unique symbol = Symbol('SectileTrackGridLayoutState')

export interface TrackGridLayoutState<ID extends StableID = StableID> {
  readonly [trackGridLayoutStateBrand]: true
  readonly rows: ExtentIndex
  readonly columns: ExtentIndex
  readonly regions: VirtualIndexedView<GridRegion<ID>>
  readonly rowGap: number
  readonly columnGap: number
  readonly rowFlow: LinearFlow
  readonly columnFlow: LinearFlow
  readonly maxRegions: number
  readonly generation: number
}

export interface TrackGridLayoutSnapshot<ID extends StableID = StableID> {
  readonly schemaVersion: 1
  readonly kind: 'track-grid'
  readonly rows: readonly Extent[]
  readonly rowMaxItems: number
  readonly columns: readonly Extent[]
  readonly columnMaxItems: number
  readonly regions: readonly GridRegion<ID>[]
  /** The regions fill the cells in their order, so the restored grid takes the mutations of a dense one. */
  readonly dense?: true
  readonly rowGap: number
  readonly columnGap: number
  readonly rowFlow: LinearFlow
  readonly columnFlow: LinearFlow
  readonly maxRegions: number
  readonly generation: number
}

export interface TrackGridLayoutInput {
  readonly rowGap?: number
  readonly columnGap?: number
  readonly rowFlow?: LinearFlow
  readonly columnFlow?: LinearFlow
  readonly maxRegions?: number
}

type TrackGridStateInput<ID extends StableID> = Omit<
  TrackGridLayoutState<ID>,
  typeof trackGridLayoutStateBrand | 'regions'
> & { readonly regions: VirtualIndexedView<GridRegion<ID>> }

export interface GridTrackMeasurement { readonly axis: 'row' | 'column'; readonly index: number; readonly extent: Extent }

export interface TrackGridExtentPatch {
  readonly index: number
  readonly deleteCount: number
  readonly inserted: readonly Extent[]
}

export type TrackGridMutation<ID extends StableID = StableID> =
  | { readonly type: 'replace-regions'; readonly regions: readonly GridRegion<ID>[] }
  | { readonly type: 'patch-dense-regions'; readonly patch: SequencePatch<ID> }
  | { readonly type: 'splice-tracks'; readonly axis: 'row' | 'column'; readonly index: number; readonly deleteCount: number; readonly inserted: readonly Extent[] }
  | {
      readonly type: 'reconfigure-dense'
      readonly rowPatch?: TrackGridExtentPatch
      readonly rowExtents?: ExtentIndex
      readonly columnPatch?: TrackGridExtentPatch
      readonly columnExtent?: Extent
      readonly regionPatch?: SequencePatch<ID>
      readonly rowGap?: number
      readonly columnGap?: number
      readonly invalidateMeasurements?: boolean
    }

export interface TrackGridLayoutPlan<ID extends StableID = StableID> extends VirtualLayoutPlan<ID> {
  readonly rowRange: TrackRange
  readonly columnRange: TrackRange
}

export const trackGridLayoutStrategy: VirtualLayoutStrategy<TrackGridLayoutState, StableID, GridTrackMeasurement, TrackGridMutation> = Object.freeze({
  kind: 'track-grid',
  supportsPrefetch: true,
  tryQuery: (state: TrackGridLayoutState, input: VirtualQueryInput) => tryQueryTrackGridLayout(state, input),
  tryMeasure: (state: TrackGridLayoutState, batch: VirtualMeasurementBatch<GridTrackMeasurement>) => tryApplyGridMeasurements(state, batch),
  tryMutate: (state: TrackGridLayoutState, input: { readonly mutation: TrackGridMutation; readonly anchor?: VirtualAnchor | null }) => tryApplyTrackGridMutation(state, input.mutation, input.anchor),
  tryScrollTarget: (state: TrackGridLayoutState, id: StableID, viewport: VirtualRect, alignment?: VirtualScrollAlignment) => tryTrackGridScrollTarget(state, id, viewport, alignment),
})

export function createTrackGridLayout<ID extends StableID>(
  rows: ExtentIndex,
  columns: ExtentIndex,
  regions: readonly GridRegion<ID>[],
  input: TrackGridLayoutInput = {},
): TrackGridLayoutState<ID> {
  return unwrap(tryCreateTrackGridLayout(rows, columns, regions, input))
}

export function createDenseTrackGridLayout<ID extends StableID>(
  rows: ExtentIndex,
  columns: ExtentIndex,
  ids: readonly ID[],
  input: TrackGridLayoutInput = {},
): TrackGridLayoutState<ID> {
  const created = tryCreateSequence(ids, {
    maxItems: input.maxRegions ?? 1_000_000,
  })
  const domain = unwrap(created)
  if (columns.size === 0 && domain.size > 0) {
    throw new RangeError('Dense grid items require at least one column.')
  }
  if (domain.size > rows.size * columns.size) {
    throw new RangeError('Dense grid tracks must contain every item.')
  }
  const state = createTrackGridLayout<ID>(rows, columns, [], input)
  return createDenseState(state, domain)
}

export function tryCreateTrackGridLayout<ID extends StableID>(
  rows: ExtentIndex,
  columns: ExtentIndex,
  regions: readonly GridRegion<ID>[],
  input: TrackGridLayoutInput = {},
): VirtualResult<TrackGridLayoutState<ID>> {
  const rowGap = input.rowGap ?? 0
  const columnGap = input.columnGap ?? 0
  const rowFlow = input.rowFlow ?? 'forward'
  const columnFlow = input.columnFlow ?? 'forward'
  const maxRegions = input.maxRegions ?? 1_000_000
  if (!finiteNonNegative(rowGap) || !finiteNonNegative(columnGap) || !validFlow(rowFlow) || !validFlow(columnFlow)) return geometryFailure('Grid gaps and flows are invalid.')
  if (!isFiniteTrackContentExtent(rows, rowGap) || !isFiniteTrackContentExtent(columns, columnGap)) {
    return geometryFailure('Grid track and gap geometry must compose to finite content extents.')
  }
  if (!Number.isSafeInteger(maxRegions) || maxRegions < 0) return fail('construction', 'invalid-max-items', 'maxRegions must be a non-negative safe integer.', { maxRegions })
  const indexed = validateRegions(rows.size, columns.size, regions, maxRegions)
  if (!indexed.ok) return indexed
  return ok(createState({ rows, columns, regions: regionArrayView(indexed.value.map(({ value }) => value)), rowGap, columnGap, rowFlow, columnFlow, maxRegions, generation: 0 }, indexed.value))
}

export function snapshotTrackGridLayout<ID extends StableID>(
  state: TrackGridLayoutState<ID>,
): TrackGridLayoutSnapshot<ID> {
  const rows = state.rows.slice(0, state.rows.size)
  const columns = state.columns.slice(0, state.columns.size)
  if (rows === null || columns === null)
    throw new Error('Internal invariant breach: grid track range is invalid.')
  const regions: GridRegion<ID>[] = []
  state.regions.forEach((region) => regions.push(Object.freeze({ ...region })))
  return Object.freeze({
    schemaVersion: 1,
    kind: 'track-grid',
    rows,
    rowMaxItems: state.rows.maxItems,
    columns,
    columnMaxItems: state.columns.maxItems,
    regions: Object.freeze(regions),
    ...(internals.get(state as TrackGridLayoutState)?.dense == null ? {} : { dense: true as const }),
    rowGap: state.rowGap,
    columnGap: state.columnGap,
    rowFlow: state.rowFlow,
    columnFlow: state.columnFlow,
    maxRegions: state.maxRegions,
    generation: state.generation,
  })
}

export function restoreTrackGridLayout<ID extends StableID>(
  snapshot: TrackGridLayoutSnapshot<ID>,
): TrackGridLayoutState<ID> {
  return unwrap(tryRestoreTrackGridLayout(snapshot))
}

export function tryRestoreTrackGridLayout<ID extends StableID>(
  snapshot: TrackGridLayoutSnapshot<ID>,
): VirtualResult<TrackGridLayoutState<ID>> {
  if (!validSnapshotHeader(snapshot)) return snapshotFailure()
  const rows = tryCreateExtentIndex(snapshot.rows, {
    maxItems: snapshot.rowMaxItems,
  })
  if (!rows.ok) return rows
  const columns = tryCreateExtentIndex(snapshot.columns, {
    maxItems: snapshot.columnMaxItems,
  })
  if (!columns.ok) return columns
  const restored = tryCreateTrackGridLayout(
    rows.value,
    columns.value,
    snapshot.regions,
    snapshot,
  )
  if (!restored.ok) return restored
  const state = { ...restored.value, generation: snapshot.generation }
  if (snapshot.dense !== true) {
    const grid = getInternals(restored.value)
    return grid.ok ? ok(createState(state, null, grid.value)) : grid
  }
  const inOrder = snapshot.regions.every(({ row, column, rowSpan = 1, columnSpan = 1 }, index) =>
    rowSpan === 1 && columnSpan === 1 && row * columns.value.size + column === index)
  if (!inOrder) return snapshotFailure()
  const domain = tryCreateSequence(snapshot.regions.map(({ id }) => id), { maxItems: snapshot.maxRegions })
  return domain.ok ? ok(createDenseState(state, domain.value)) : domain
}

export function queryTrackGridLayout<ID extends StableID>(state: TrackGridLayoutState<ID>, input: VirtualQueryInput): TrackGridLayoutPlan<ID> {
  return unwrap(tryQueryTrackGridLayout(state, input))
}

export function tryQueryTrackGridLayout<ID extends StableID>(state: TrackGridLayoutState<ID>, input: VirtualQueryInput): VirtualResult<TrackGridLayoutPlan<ID>> {
  const normalized = normalizeQuery(input)
  if (!normalized.ok) return normalized
  const grid = getInternals(state)
  if (!grid.ok) return grid
  const { viewport } = normalized.value
  let renderBounds = normalized.value.renderBounds
  let rowRange = trackRange(state.rows, state.rowGap, state.rowFlow, renderBounds.y, renderBounds.y + renderBounds.height)
  let columnRange = trackRange(state.columns, state.columnGap, state.columnFlow, renderBounds.x, renderBounds.x + renderBounds.width)
  if (input.measurementRepair !== undefined) {
    const { overscan } = normalized.value
    const repair = measurementPrefetch(input.measurementRepair, viewport, overscan,
      rowRange.end - rowRange.start, columnRange.end - columnRange.start)
    if (repair !== undefined) return tryQueryTrackGridLayout(state, { viewport, overscan, prefetch: repair })
  }
  const budget = normalized.value.prefetch
  let prefetch: GridPrefetch | undefined
  if (budget !== undefined) {
    const base = budget.baseBounds
    const baseRows = trackRange(state.rows, state.rowGap, state.rowFlow, base.y, base.y + base.height)
    const baseColumns = trackRange(state.columns, state.columnGap, state.columnFlow, base.x, base.x + base.width)
    if (!trackGridPrefetchFits(state, baseRows, rowRange, baseColumns.end - baseColumns.start, columnRange.end - columnRange.start,
      budget.maxItems)) {
      renderBounds = base
      rowRange = baseRows
      columnRange = baseColumns
    } else {
      prefetch = { rows: baseRows, columns: baseColumns, admit: prepareVirtualPrefetch(normalized.value)! }
    }
  }
  if (grid.value.dense !== null) {
    return queryDenseGrid(state, grid.value.dense, viewport, renderBounds, rowRange, columnRange, prefetch)
      ?? tryQueryTrackGridLayout(state, { viewport, overscan: normalized.value.overscan })
  }
  const candidates: IndexedRegion<ID>[] = []
  queryRows(grid.value.root, rowRange.start, rowRange.end, candidates)
  const placements: VirtualPlacement<ID>[] = []
  for (const candidate of candidates) {
    if (candidate.value.column >= columnRange.end || candidate.columnEnd <= columnRange.start) continue
    const rect = regionRect(state, candidate.value)
    if (rect === null || !placedIn(rect, renderBounds)) continue
    const outsideBase = prefetch !== undefined && (candidate.value.row >= prefetch.rows.end || candidate.rowEnd <= prefetch.rows.start
      || candidate.value.column >= prefetch.columns.end || candidate.columnEnd <= prefetch.columns.start)
    if (prefetch?.admit(rect, outsideBase) === false) return tryQueryTrackGridLayout(state, { viewport, overscan: normalized.value.overscan })
    placements.push(Object.freeze({ id: candidate.value.id, index: candidate.index, rect, visible: !outsideBase && placedIn(rect, viewport) }))
  }
  placements.sort((left, right) => left.index - right.index)
  const frozen = Object.freeze(placements)
  return ok(Object.freeze({
    generation: state.generation,
    contentSize: contentSize(state),
    viewport,
    renderBounds,
    placements: frozen,
    anchor: anchorForPlan(viewport, frozen),
    rowRange,
    columnRange,
  }))
}

export function applyGridMeasurements<ID extends StableID>(state: TrackGridLayoutState<ID>, batch: VirtualMeasurementBatch<GridTrackMeasurement, ID>): VirtualLayoutMutation<TrackGridLayoutState<ID>> {
  return unwrap(tryApplyGridMeasurements(state, batch))
}

export function tryApplyGridMeasurements<ID extends StableID>(state: TrackGridLayoutState<ID>, batch: VirtualMeasurementBatch<GridTrackMeasurement, ID>): VirtualResult<VirtualLayoutMutation<TrackGridLayoutState<ID>>> {
  return asTransitionRejection(measureGrid(state, batch))
}

function measureGrid<ID extends StableID>(state: TrackGridLayoutState<ID>, batch: VirtualMeasurementBatch<GridTrackMeasurement, ID>): VirtualResult<VirtualLayoutMutation<TrackGridLayoutState<ID>>> {
  const refused = measurementBatchFailure(batch, state.generation)
  if (refused !== null) return refused
  if (batch.measurements.length === 0) return noOp(state)
  const rowUpdates: ExtentUpdate[] = []
  const columnUpdates: ExtentUpdate[] = []
  for (const measurement of batch.measurements) {
    try {
      const { axis, index, extent } = measurement
      if (axis !== 'row' && axis !== 'column') return gridTransitionFailure('virtual-layout-measurement-invalid', 'Grid measurements require a row or column axis.', { measurement });
      (axis === 'row' ? rowUpdates : columnUpdates).push({ index, extent })
    } catch {
      return gridTransitionFailure('extent-index-update-invalid', 'Grid measurement properties must be readable.')
    }
  }
  const rows = state.rows.update(rowUpdates)
  if (!rows.ok) return rows
  const columns = state.columns.update(columnUpdates)
  if (!columns.ok) return columns
  const anchor = batch.anchor
  if (rows.value === state.rows && columns.value === state.columns) return noOp(state)
  const generation = nextGeneration(state.generation)
  if (!generation.ok) return generation
  const before = anchorRect(state, anchor)
  const grid = getInternals(state)
  if (!grid.ok) return grid
  const next = createState({ ...state, rows: rows.value, columns: columns.value, generation: generation.value }, null, grid.value)
  const x = measuredTrackShrink(state.columns, columns.value, columnUpdates)
  const y = measuredTrackShrink(state.rows, rows.value, rowUpdates)
  const measurementRepair = x === undefined && y === undefined ? undefined
    : Object.freeze({ ...(x === undefined ? {} : { x }), ...(y === undefined ? {} : { y }) })
  return ok(Object.freeze({ state: next, scrollDelta: anchorDelta(before, anchorRect(next, anchor)),
    ...(measurementRepair === undefined ? {} : { measurementRepair }) }))
}

function measuredTrackShrink(previous: ExtentIndex, next: ExtentIndex, updates: readonly ExtentUpdate[]): VirtualMeasurementShrink | undefined {
  if (previous === next) return undefined
  let shrink: VirtualMeasurementShrink | undefined
  for (const { index } of updates) {
    const before = extentValue(previous.extentAt(index)!)
    const after = extentValue(next.extentAt(index)!)
    shrink = largestMeasurementShrink(shrink, before, after)
  }
  return shrink === undefined ? undefined : Object.freeze(shrink)
}

export function applyTrackGridMutation<ID extends StableID>(state: TrackGridLayoutState<ID>, mutation: TrackGridMutation<ID>, anchor: VirtualAnchor<ID> | null = null): VirtualLayoutMutation<TrackGridLayoutState<ID>> {
  return unwrap(tryApplyTrackGridMutation(state, mutation, anchor))
}

function gridMutationResult<ID extends StableID>(
  state: TrackGridLayoutState<ID>,
  before: VirtualRect | null,
  anchor: VirtualAnchor<ID> | null | undefined,
): VirtualResult<VirtualLayoutMutation<TrackGridLayoutState<ID>>> {
  return ok(Object.freeze({ state, scrollDelta: anchorDelta(before, anchorRect(state, anchor)) }))
}

function gridTransitionFailure<Code extends VirtualErrorCode>(
  code: Code,
  message: string,
  details?: Readonly<Record<string, unknown>>,
): VirtualResult<never, Code> {
  return fail('transition-rejection', code, message, details)
}

function invalidGridMutation(message: string, details?: Readonly<Record<string, unknown>>): VirtualResult<never> {
  return gridTransitionFailure('virtual-layout-mutation-invalid', message, details)
}

function denseGridTracksInvalid(): VirtualResult<never> {
  return gridTransitionFailure('virtual-layout-region-invalid', 'Dense grid tracks must contain every item.')
}

function denseGridFits(rows: ExtentIndex, columns: ExtentIndex, count: number): boolean {
  return (columns.size > 0 || count === 0) && count <= rows.size * columns.size
}

function denseGridMutationResult<ID extends StableID>(
  state: TrackGridLayoutState<ID>,
  domain: Sequence<ID>,
  rows: ExtentIndex,
  columns: ExtentIndex,
  before: VirtualRect | null,
  anchor: VirtualAnchor<ID> | null,
): VirtualResult<VirtualLayoutMutation<TrackGridLayoutState<ID>>> {
  const generation = nextGeneration(state.generation)
  if (!generation.ok) return generation
  return gridMutationResult(
    createDenseState({ ...state, rows, columns, generation: generation.value }, domain),
    before,
    anchor,
  )
}

export function tryApplyTrackGridMutation<ID extends StableID>(state: TrackGridLayoutState<ID>, mutation: TrackGridMutation<ID>, anchor: VirtualAnchor<ID> | null = null): VirtualResult<VirtualLayoutMutation<TrackGridLayoutState<ID>>> {
  return asTransitionRejection(mutateGrid(state, mutation, anchor))
}

function mutateGrid<ID extends StableID>(state: TrackGridLayoutState<ID>, mutation: TrackGridMutation<ID>, anchor: VirtualAnchor<ID> | null): VirtualResult<VirtualLayoutMutation<TrackGridLayoutState<ID>>> {
  if (!isRecord(mutation) || (mutation.type !== 'replace-regions' && mutation.type !== 'patch-dense-regions' && mutation.type !== 'splice-tracks' && mutation.type !== 'reconfigure-dense')) return invalidGridMutation('Grid mutation type is unsupported.', { mutation })
  if (!readableGridMutation(mutation)) return invalidGridMutation('A grid mutation requires lists of regions, extents and identities.', { mutation })
  const before = anchorRect(state, anchor)
  const current = getInternals(state)
  if (!current.ok) return current
  const dense = current.value.dense
  if (mutation.type === 'reconfigure-dense') {
    if (dense === null) return invalidGridMutation('Dense grid reconfiguration requires a dense grid state.')
    const previousRows = mutation.invalidateMeasurements ? invalidateExactExtents(state.rows) : state.rows
    if (mutation.rowExtents !== undefined && mutation.rowPatch !== undefined) {
      return invalidGridMutation('Dense grid row patches and replacement extents are mutually exclusive.')
    }
    const rows = mutation.rowExtents === undefined ? applyTrackPatch(previousRows, mutation.rowPatch) : ok(mutation.rowExtents)
    if (!rows.ok) return rows
    if (mutation.columnExtent !== undefined && mutation.columnPatch !== undefined) {
      return invalidGridMutation('Dense grid column patches and uniform extents are mutually exclusive.')
    }
    const columns = mutation.columnExtent === undefined
      ? applyTrackPatch(state.columns, mutation.columnPatch)
      : tryCreateUniformExtentIndex(state.columns.size, mutation.columnExtent, { maxItems: state.columns.maxItems })
    if (!columns.ok) return columns
    const domain = mutation.regionPatch === undefined
      ? ok(dense.domain)
      : tryApplySequencePatch(dense.domain, mutation.regionPatch, {
          maxItems: state.maxRegions,
        })
    if (!domain.ok) return domain
    if (rows.value.maxItems !== state.rows.maxItems || !denseGridFits(rows.value, columns.value, domain.value.size)) return denseGridTracksInvalid()
    const rowGap = mutation.rowGap ?? state.rowGap
    const columnGap = mutation.columnGap ?? state.columnGap
    if (!finiteNonNegative(rowGap) || !finiteNonNegative(columnGap)
      || !isFiniteTrackContentExtent(rows.value, rowGap) || !isFiniteTrackContentExtent(columns.value, columnGap)) {
      return gridTransitionFailure('virtual-layout-geometry-invalid', 'Grid track and gap geometry must compose to finite content extents.')
    }
    if (
      rows.value === state.rows
      && columns.value === state.columns
      && domain.value === dense.domain
      && rowGap === state.rowGap
      && columnGap === state.columnGap
    ) return noOp(state)
    return denseGridMutationResult({ ...state, rowGap, columnGap }, domain.value, rows.value, columns.value, before, anchor)
  }
  if (mutation.type === 'patch-dense-regions') {
    if (dense === null) return invalidGridMutation('Dense region patches require a dense grid state.')
    const domain = tryApplySequencePatch(dense.domain, mutation.patch, {
      maxItems: state.maxRegions,
    })
    if (!domain.ok) return domain
    if (domain.value === dense.domain) return noOp(state)
    if (!denseGridFits(state.rows, state.columns, domain.value.size)) return denseGridTracksInvalid()
    return denseGridMutationResult(state, domain.value, state.rows, state.columns, before, anchor)
  }
  let rows = state.rows
  let columns = state.columns
  let regions: readonly GridRegion<ID>[]
  if (mutation.type === 'replace-regions') regions = mutation.regions
  else {
    const target = mutation.axis === 'row' ? rows : columns
    const changed = target.splice(mutation.index, mutation.deleteCount, mutation.inserted)
    if (!changed.ok) return changed
    if (mutation.deleteCount === 0 && mutation.inserted.length === 0) return noOp(state)
    if (mutation.axis === 'row') rows = changed.value
    else columns = changed.value
    if (
      dense === null
      && mutation.deleteCount === 0
      && mutation.inserted.length > 0
      && mutation.index === target.size
    ) {
      const generation = nextGeneration(state.generation)
      if (!generation.ok) return generation
      const next = createState({ ...state, rows, columns, generation: generation.value }, null, current.value)
      return gridMutationResult(next, before, anchor)
    }
    regions = state.regions.toArray()
    if (dense === null) {
      const transformed = transformRegions(regions, mutation.axis, mutation.index, mutation.deleteCount, mutation.inserted.length)
      if (!transformed.ok) return transformed
      regions = transformed.value
    }
  }
  if (dense !== null && mutation.type === 'splice-tracks') {
    if (!denseGridFits(rows, columns, dense.domain.size)) return denseGridTracksInvalid()
    return denseGridMutationResult(state, dense.domain, rows, columns, before, anchor)
  }
  const validated = validateRegions(rows.size, columns.size, regions, state.maxRegions)
  if (!validated.ok) return validated
  if (mutation.type === 'replace-regions' && holdsSame(state.regions, validated.value.map(({ value }) => value), sameGridRegion)) return noOp(state)
  const generation = nextGeneration(state.generation)
  if (!generation.ok) return generation
  const next = createState({ ...state, rows, columns, regions: regionArrayView(validated.value.map(({ value }) => value)), generation: generation.value }, validated.value)
  return gridMutationResult(next, before, anchor)
}

function readableGridMutation<ID extends StableID>(mutation: TrackGridMutation<ID>): boolean {
  if (mutation.type === 'replace-regions') return isRecordList(mutation.regions)
  if (mutation.type === 'patch-dense-regions') return isSequencePatch(mutation.patch)
  if (mutation.type === 'splice-tracks') return (mutation.axis === 'row' || mutation.axis === 'column') && Array.isArray(mutation.inserted)
  return [mutation.rowPatch, mutation.columnPatch].every((patch) => patch === undefined || (isRecord(patch) && Array.isArray(patch.inserted)))
    && (mutation.rowExtents === undefined || isRecord(mutation.rowExtents))
    && (mutation.regionPatch === undefined || isSequencePatch(mutation.regionPatch))
}

function applyTrackPatch(
  target: ExtentIndex,
  patch: TrackGridExtentPatch | undefined,
): VirtualResult<ExtentIndex> {
  if (patch === undefined) return ok(target)
  return target.splice(
    patch.index,
    patch.deleteCount,
    patch.inserted,
  )
}

export function trackGridScrollTarget<ID extends StableID>(state: TrackGridLayoutState<ID>, id: ID, viewport: VirtualRect, alignment: VirtualScrollAlignment = 'nearest'): VirtualPoint {
  return unwrap(tryTrackGridScrollTarget(state, id, viewport, alignment))
}

export function tryTrackGridScrollTarget<ID extends StableID>(state: TrackGridLayoutState<ID>, id: ID, viewport: VirtualRect, alignment: VirtualScrollAlignment = 'nearest'): VirtualResult<VirtualPoint> {
  const from = scrollTargetViewport(viewport, alignment)
  if (!from.ok) return from
  const canonicalViewport = from.value
  const grid = getInternals(state)
  if (!grid.ok) return grid
  const denseIndex = grid.value.dense?.domain.indexOf(id) ?? null
  const region = grid.value.byID?.get(id)
  const rect = denseIndex !== null
    ? denseRegionRect(state, denseIndex, grid.value.dense!.columnCount)
    : region === undefined ? null : regionRect(state, region.value)
  if (rect === null) return gridTransitionFailure('virtual-layout-scroll-target-invalid', 'Scroll target must exist in the grid region domain.', { id })
  const size = contentSize(state)
  return ok(Object.freeze({
    x: alignedScrollOffset(rect.x, rect.width, canonicalViewport.x, canonicalViewport.width, size.width, alignment),
    y: alignedScrollOffset(rect.y, rect.height, canonicalViewport.y, canonicalViewport.height, size.height, alignment),
  }))
}

export function trackGridRegionRect<ID extends StableID>(state: TrackGridLayoutState<ID>, id: ID): VirtualRect | null {
  const grid = internals.get(state as TrackGridLayoutState)
  const denseIndex = grid?.dense?.domain.indexOf(id) ?? null
  if (denseIndex !== null) return denseRegionRect(state, denseIndex, grid!.dense!.columnCount)
  const region = grid?.byID?.get(id)
  return region === undefined ? null : regionRect(state, region.value as GridRegion<ID>)
}

function createState<ID extends StableID>(state: TrackGridStateInput<ID>, indexed: readonly IndexedRegion<ID>[] | null, reusable?: GridInternals<ID>): TrackGridLayoutState<ID> {
  const mutable = { ...state }
  Object.defineProperty(mutable, trackGridLayoutStateBrand, { value: true })
  const frozen = Object.freeze(mutable) as TrackGridLayoutState<ID>
  if (reusable !== undefined) {
    internals.set(frozen, reusable as GridInternals<StableID>)
    return frozen
  }
  if (indexed === null) throw new Error('Internal invariant breach: grid regions require an index.')
  const sorted = [...indexed].sort(compareRegions)
  internals.set(frozen, { root: buildRegionTree(sorted, 0, sorted.length), byID: new Map(indexed.map((region) => [region.value.id, region])), dense: null } as GridInternals<StableID>)
  return frozen
}

function createDenseState<ID extends StableID>(
  state: TrackGridStateInput<ID>,
  domain: Sequence<ID>,
): TrackGridLayoutState<ID> {
  const columnCount = state.columns.size
  const regions = denseRegions(domain, columnCount)
  return createState(
    { ...state, regions },
    null,
    { root: null, byID: null, dense: Object.freeze({ domain, columnCount }) },
  )
}

function denseRegions<ID extends StableID>(
  domain: Sequence<ID>,
  columnCount: number,
): VirtualIndexedView<GridRegion<ID>> {
  return createIndexedView(domain.size, (index) => {
    const id = domain.at(index)
    if (id === null) return undefined
    return Object.freeze({
      id,
      row: Math.floor(index / columnCount),
      column: index % columnCount,
    })
  })
}

function regionArrayView<ID extends StableID>(regions: GridRegion<ID>[]): VirtualIndexedView<GridRegion<ID>> {
  const owned = Object.freeze(regions)
  return createIndexedView(owned.length, (index) => owned[index])
}

function createIndexedView<T>(size: number, read: (index: number) => T | undefined): VirtualIndexedView<T> {
  const at = (index: number): T | undefined => Number.isSafeInteger(index) && index >= 0 && index < size
    ? read(index)
    : undefined
  const iterate = function* iterate(): IterableIterator<T> {
    for (let index = 0; index < size; index += 1) {
      const value = read(index)
      if (value !== undefined) yield value
    }
  }
  const forEach = (callback: (value: T, index: number) => void): void => {
    for (let index = 0; index < size; index += 1) {
      const value = read(index)
      if (value !== undefined) callback(value, index)
    }
  }
  return Object.freeze({
    size,
    at,
    iterate,
    forEach,
    toArray: (): readonly T[] => {
      const output = new Array<T>(size)
      forEach((value, index) => { output[index] = value })
      return Object.freeze(output)
    },
  })
}

function queryDenseGrid<ID extends StableID>(
  state: TrackGridLayoutState<ID>,
  dense: DenseGridInternals<ID>,
  viewport: VirtualRect,
  renderBounds: VirtualRect,
  rowRange: TrackRange,
  columnRange: TrackRange,
  prefetch: GridPrefetch | undefined,
): VirtualResult<TrackGridLayoutPlan<ID>> | null {
  const placements: VirtualPlacement<ID>[] = []
  for (let row = rowRange.start; row < rowRange.end; row += 1) {
    for (let column = columnRange.start; column < columnRange.end; column += 1) {
      const index = row * dense.columnCount + column
      const id = dense.domain.at(index)
      if (id === null) continue
      const rect = denseRegionRect(state, index, dense.columnCount)
      if (rect === null || !placedIn(rect, renderBounds)) continue
      const outsideBase = prefetch !== undefined && (row < prefetch.rows.start || row >= prefetch.rows.end
        || column < prefetch.columns.start || column >= prefetch.columns.end)
      if (prefetch?.admit(rect, outsideBase) === false) return null
      placements.push(Object.freeze({
        id,
        index,
        rect,
        visible: !outsideBase && placedIn(rect, viewport),
      }))
    }
  }
  const frozen = Object.freeze(placements)
  return ok(Object.freeze({
    generation: state.generation,
    contentSize: contentSize(state),
    viewport,
    renderBounds,
    placements: frozen,
    anchor: anchorForPlan(viewport, frozen),
    rowRange,
    columnRange,
  }))
}

function denseRegionRect<ID extends StableID>(
  state: TrackGridLayoutState<ID>,
  index: number,
  columnCount: number,
): VirtualRect | null {
  if (columnCount === 0) return null
  const row = Math.floor(index / columnCount)
  const column = index % columnCount
  const rowSpan = trackSpan(state.rows, state.rowGap, state.rowFlow, row, 1)
  const columnSpan = trackSpan(state.columns, state.columnGap, state.columnFlow, column, 1)
  return rowSpan === null || columnSpan === null ? null : Object.freeze({
    x: columnSpan.start,
    y: rowSpan.start,
    width: columnSpan.extent,
    height: rowSpan.extent,
  })
}

function validateRegions<ID extends StableID>(rowCount: number, columnCount: number, regions: readonly GridRegion<ID>[], maxRegions: number): VirtualResult<readonly IndexedRegion<ID>[]> {
  if (!isRecordList(regions)) return fail('construction', 'virtual-layout-region-invalid', 'Grid regions must be a list of regions.', { regions })
  if (regions.length > maxRegions) return fail('resource-rejection', 'item-ceiling-exceeded', 'Grid regions exceed maxRegions.', { size: regions.length, maxRegions })
  const domain = tryCreateSequence(regions.map(({ id }) => id), { maxItems: Math.max(1, maxRegions) })
  if (!domain.ok) return domain
  const indexed: IndexedRegion<ID>[] = []
  for (let index = 0; index < regions.length; index += 1) {
    const region = regions[index]!
    const rowSpan = region.rowSpan ?? 1
    const columnSpan = region.columnSpan ?? 1
    if (!positiveSafe(rowSpan) || !positiveSafe(columnSpan) || !nonNegativeSafe(region.row) || !nonNegativeSafe(region.column)
      || region.row + rowSpan > rowCount || region.column + columnSpan > columnCount) {
      return fail('construction', 'virtual-layout-region-invalid', 'Grid regions require unique stable IDs and valid track spans.', { region, rowCount, columnCount })
    }
    const value = Object.freeze({ id: region.id, row: region.row, column: region.column, ...(rowSpan === 1 ? {} : { rowSpan }), ...(columnSpan === 1 ? {} : { columnSpan }) }) as GridRegion<ID>
    indexed.push(Object.freeze({ value, index, rowEnd: region.row + rowSpan, columnEnd: region.column + columnSpan }))
  }
  const sorted = [...indexed].sort(compareRegions)
  const overlap = findRegionOverlap(sorted)
  if (overlap !== null) {
    return fail('construction', 'virtual-layout-region-overlap', 'Track-grid regions cannot overlap.', {
      left: overlap[0].value.id,
      right: overlap[1].value.id,
    })
  }
  return ok(Object.freeze(indexed))
}

function transformRegions<ID extends StableID>(regions: readonly GridRegion<ID>[], axis: 'row' | 'column', index: number, deleteCount: number, insertedCount: number): VirtualResult<readonly GridRegion<ID>[]> {
  const removedEnd = index + deleteCount
  const delta = insertedCount - deleteCount
  const result: GridRegion<ID>[] = []
  for (const region of regions) {
    const start = axis === 'row' ? region.row : region.column
    const span = axis === 'row' ? region.rowSpan ?? 1 : region.columnSpan ?? 1
    const end = start + span
    const insertionSplitsRegion = deleteCount === 0 && start < index && index < end
    const deletionTouchesRegion = deleteCount > 0 && start < removedEnd && end > index
    if (insertionSplitsRegion || deletionTouchesRegion) return invalidGridMutation('Track splice intersects a region; replace regions atomically to define the new spans.', { id: region.id, axis, index, deleteCount })
    const nextStart = start >= removedEnd ? start + delta : start
    result.push(Object.freeze(axis === 'row' ? { ...region, row: nextStart } : { ...region, column: nextStart }))
  }
  return ok(Object.freeze(result))
}

function regionRect<ID extends StableID>(state: TrackGridLayoutState<ID>, region: GridRegion<ID>): VirtualRect | null {
  const row = trackSpan(state.rows, state.rowGap, state.rowFlow, region.row, region.rowSpan ?? 1)
  const column = trackSpan(state.columns, state.columnGap, state.columnFlow, region.column, region.columnSpan ?? 1)
  return row === null || column === null ? null : Object.freeze({ x: column.start, y: row.start, width: column.extent, height: row.extent })
}

function anchorRect<ID extends StableID>(state: TrackGridLayoutState<ID>, anchor: VirtualAnchor<ID> | null | undefined): VirtualRect | null {
  return anchor === null || anchor === undefined ? null : trackGridRegionRect(state, anchor.id)
}

function contentSize<ID extends StableID>(state: TrackGridLayoutState<ID>): { readonly width: number; readonly height: number } {
  return Object.freeze({ width: trackContentExtent(state.columns, state.columnGap), height: trackContentExtent(state.rows, state.rowGap) })
}

function getInternals<ID extends StableID>(state: TrackGridLayoutState<ID>): VirtualResult<GridInternals<ID>> {
  const value = internals.get(state as TrackGridLayoutState)
  return value === undefined ? fail('construction', 'virtual-layout-domain-mismatch', 'Grid layout state must be created by createTrackGridLayout().') : ok(value as GridInternals<ID>)
}

function validSnapshotHeader<ID extends StableID>(snapshot: TrackGridLayoutSnapshot<ID>): boolean {
  return snapshot !== null
    && typeof snapshot === 'object'
    && snapshot.schemaVersion === 1
    && snapshot.kind === 'track-grid'
    && Array.isArray(snapshot.rows)
    && Array.isArray(snapshot.columns)
    && Array.isArray(snapshot.regions)
    && Number.isSafeInteger(snapshot.rowMaxItems)
    && snapshot.rowMaxItems >= snapshot.rows.length
    && Number.isSafeInteger(snapshot.columnMaxItems)
    && snapshot.columnMaxItems >= snapshot.columns.length
    && Number.isSafeInteger(snapshot.maxRegions)
    && snapshot.maxRegions >= snapshot.regions.length
    && Number.isSafeInteger(snapshot.generation)
    && snapshot.generation >= 0
}
function snapshotFailure<T>(): VirtualResult<T> { return fail('construction', 'virtual-layout-snapshot-invalid', 'Track-grid layout snapshot is invalid.') }

function compareRegions<ID extends StableID>(left: IndexedRegion<ID>, right: IndexedRegion<ID>): number {
  return left.value.row - right.value.row || left.value.column - right.value.column || left.index - right.index
}

function anchorDelta(before: VirtualRect | null, after: VirtualRect | null): VirtualPoint { return before === null || after === null ? ZERO_POINT : pointDelta(before, after) }
function nextGeneration(generation: number): VirtualResult<number> { return generation === Number.MAX_SAFE_INTEGER ? fail('resource-rejection', 'virtual-layout-generation-exhausted', 'Layout generation reached the safe-integer ceiling.') : ok(generation + 1) }
function geometryFailure<T>(message: string): VirtualResult<T> { return fail('construction', 'virtual-layout-geometry-invalid', message) }
function finiteNonNegative(value: number): boolean { return Number.isFinite(value) && value >= 0 }
function positiveSafe(value: number): boolean { return Number.isSafeInteger(value) && value > 0 }
function nonNegativeSafe(value: number): boolean { return Number.isSafeInteger(value) && value >= 0 }
function validFlow(value: string): value is LinearFlow { return value === 'forward' || value === 'reverse' }
