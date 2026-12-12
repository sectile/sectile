import type { Result } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import { tryCreateSequence, type SequencePatch } from '@sectile/core/sequence'
import type { VirtualErrorCode } from '@sectile/virtual'
import { tryCreateExtentIndex, tryCreateUniformExtentIndex, type Extent } from '@sectile/virtual/extent-index'
import {
  linearLayoutStrategy,
  tryApplyLinearPatch,
  tryCreateLinearLayout,
  type LinearMeasurement,
  type LinearLayoutState,
  type LinearPatch,
} from '@sectile/virtual/linear-layout'
import {
  partitionedTrackGridLayoutStrategy,
  tryApplyPartitionedTrackGridMutation,
  tryCreatePartitionedTrackGridLayout,
  type PartitionedTrack,
  type PartitionedTrackGridLayoutState,
  type PartitionedTrackGridMeasurement,
  type PartitionedTrackGridMutation,
  type PartitionedTrackGridRegion,
} from '@sectile/virtual/partitioned-track-grid-layout'
import type { VirtualIndexedView, VirtualLayoutStrategy } from '@sectile/virtual/layout'
import type { DataGridProjection } from './profiles/data-grid.js'
import type { DataTableProjection } from './profiles/data-table.js'
import type { DataTreeGridProjection } from './profiles/data-tree-grid.js'
import { encodeTabularCellID, getTabularCellSpan } from './model/model.js'
import type {
  TabularCellAddress,
  TabularCellID,
  TabularColumnID,
  TabularErrorCode,
  TabularRowID,
  TabularSpanProjection,
} from './tabular.contracts.js'

export type TabularVirtualErrorCode = TabularErrorCode | VirtualErrorCode | 'extent-policy-failed' | 'partition-ceiling-exceeded' | 'virtual-generation-mismatch'
export type TabularVirtualResult<T> = Result<T, TabularVirtualErrorCode>

export interface TabularVirtualLimits {
  readonly maxPartitions: number
  readonly maxProjectedCells: number
}

export type TabularVirtualExtentPolicy<ID extends string> =
  | { readonly kind: 'uniform'; readonly extent: Extent }
  | { readonly kind: 'by-id'; readonly getExtent: (id: ID, index: number) => Extent }

export interface TabularVirtualLocator<ID extends string> {
  readonly id: ID
  readonly index: number
}

export interface DataTableVirtualAdapterOptions {
  readonly projection: DataTableProjection
  readonly rowExtents: TabularVirtualExtentPolicy<TabularRowID>
  readonly crossExtent: number
  readonly limits?: Partial<TabularVirtualLimits>
}

export interface DataGridVirtualAdapterOptions {
  readonly projection: DataGridProjection
  readonly rowExtents: TabularVirtualExtentPolicy<TabularRowID>
  readonly columnExtents: TabularVirtualExtentPolicy<TabularColumnID>
  readonly limits?: Partial<TabularVirtualLimits>
}

export interface DataTreeGridVirtualAdapterOptions {
  readonly projection: DataTreeGridProjection
  readonly rowExtents: TabularVirtualExtentPolicy<TabularRowID>
  readonly columnExtents: TabularVirtualExtentPolicy<TabularColumnID>
  readonly limits?: Partial<TabularVirtualLimits>
}

export interface DataTableVirtualAdapter {
  readonly projectionGeneration: number
  readonly state: LinearLayoutState<TabularRowID>
  readonly strategy: VirtualLayoutStrategy<LinearLayoutState<TabularRowID>, TabularRowID, LinearMeasurement, LinearPatch<TabularRowID>>
  locateRow(rowID: TabularRowID): TabularVirtualLocator<TabularRowID> | null
}

type GridVirtualState = PartitionedTrackGridLayoutState<TabularCellID, TabularRowID, TabularColumnID>
type GridVirtualMutation = PartitionedTrackGridMutation<TabularCellID, TabularRowID, TabularColumnID>

export interface DataGridVirtualAdapter {
  readonly projectionGeneration: number
  readonly state: GridVirtualState
  readonly strategy: VirtualLayoutStrategy<GridVirtualState, TabularCellID, PartitionedTrackGridMeasurement<TabularRowID, TabularColumnID>, GridVirtualMutation>
  locateRow(rowID: TabularRowID): TabularVirtualLocator<TabularRowID> | null
  locateColumn(columnID: TabularColumnID): TabularVirtualLocator<TabularColumnID> | null
  locateCell(cell: TabularCellAddress): TabularVirtualLocator<TabularCellID> | null
}

export interface DataTreeGridVirtualAdapter extends DataGridVirtualAdapter {}

export interface DataTableVirtualReconciliation {
  readonly expectedVirtualGeneration: number
  readonly projectionGeneration: number
  readonly mutations: readonly LinearPatch<TabularRowID>[]
  readonly state: LinearLayoutState<TabularRowID>
  readonly adapter: DataTableVirtualAdapter
}

export interface DataGridVirtualReconciliation {
  readonly expectedVirtualGeneration: number
  readonly projectionGeneration: number
  readonly mutations: readonly GridVirtualMutation[]
  readonly state: GridVirtualState
  readonly adapter: DataGridVirtualAdapter
}

export interface DataTreeGridVirtualReconciliation extends Omit<DataGridVirtualReconciliation, 'adapter'> {
  readonly adapter: DataTreeGridVirtualAdapter
}

/** How a grid projection's cells map to its regions: the first row that has cells and, with spans, where each row's regions start. */
interface GridRegionShape {
  readonly firstCellRow: number
  /** Region index at which each cell row starts, plus the total; null while no cell is merged. */
  readonly rowStarts: Int32Array | null
  readonly spans: TabularSpanProjection
}

interface TablePrivate {
  readonly rowExtents: TabularVirtualExtentPolicy<TabularRowID>
  readonly limits: TabularVirtualLimits
}

interface GridPrivate extends TablePrivate {
  readonly columnExtents: TabularVirtualExtentPolicy<TabularColumnID>
}

const tablePrivate = new WeakMap<DataTableVirtualAdapter, TablePrivate>()
const gridPrivate = new WeakMap<DataGridVirtualAdapter, GridPrivate>()
const DEFAULT_LIMITS: TabularVirtualLimits = Object.freeze({ maxPartitions: 9, maxProjectedCells: 1_000_000 })
const SPARSE_PATCH_BUDGET = 32

/**
 * A gap or a detail is one layout row, keyed like the grid projection keys it. A detail is measured
 * as a variable-extent row through its key; the adapter lays it out as an ordinary row of the
 * viewport, and a host that draws it as one full-width layer reads its extent from this key.
 */
function projectedRowKey(row: DataTableProjection['rows'][number]): TabularRowID {
  return row.kind === 'gap' ? `gap:${row.start}` : row.kind === 'detail' ? `detail:${row.parentRowID}` : row.id
}

export function createDataTableVirtualAdapter(options: DataTableVirtualAdapterOptions): DataTableVirtualAdapter {
  return unwrap(tryCreateDataTableVirtualAdapter(options))
}

export function tryCreateDataTableVirtualAdapter(options: DataTableVirtualAdapterOptions): TabularVirtualResult<DataTableVirtualAdapter> {
  const limits = normalizeLimits(options.limits)
  if (!limits.ok) return limits
  const projectedRows = options.projection.rows
  const bounded = preflightTableRows(projectedRows.length, limits.value.maxProjectedCells)
  if (!bounded.ok) return bounded
  const ids = projectedRows.map(projectedRowKey)
  const sequence = tryCreateSequence(ids, { maxItems: limits.value.maxProjectedCells })
  if (!sequence.ok) return sequence
  const extents = createExtentDomain(ids, options.rowExtents, limits.value.maxProjectedCells, 'row')
  if (!extents.ok) return extents
  const state = tryCreateLinearLayout(sequence.value, extents.value, {
    axis: 'vertical',
    crossExtent: options.crossExtent,
  })
  if (!state.ok) return state
  return success(createTableAdapter(options.projection.generation, state.value, options.rowExtents, limits.value))
}

export function reconcileDataTableVirtualAdapter(
  adapter: DataTableVirtualAdapter,
  currentState: LinearLayoutState<TabularRowID>,
  nextProjection: DataTableProjection,
): TabularVirtualResult<DataTableVirtualReconciliation> {
  const privateState = tablePrivate.get(adapter)
  if (privateState === undefined || !compatibleLinearState(adapter.state, currentState)) return generationMismatch(adapter.state.generation, currentState.generation)
  const projectedRows = nextProjection.rows
  const bounded = preflightTableRows(projectedRows.length, privateState.limits.maxProjectedCells)
  if (!bounded.ok) return bounded
  const target = projectedRows.map(projectedRowKey)
  const reconciled = reconcileLinear(currentState, target, privateState.rowExtents)
  if (!reconciled.ok) return reconciled
  const next = createTableAdapter(nextProjection.generation, reconciled.value.state, privateState.rowExtents, privateState.limits)
  return success(Object.freeze({
    expectedVirtualGeneration: currentState.generation,
    projectionGeneration: nextProjection.generation,
    mutations: reconciled.value.mutations,
    state: reconciled.value.state,
    adapter: next,
  }))
}

export function createDataGridVirtualAdapter(options: DataGridVirtualAdapterOptions): DataGridVirtualAdapter {
  return unwrap(tryCreateDataGridVirtualAdapter(options))
}

export function tryCreateDataGridVirtualAdapter(options: DataGridVirtualAdapterOptions): TabularVirtualResult<DataGridVirtualAdapter> {
  return tryCreateGridAdapter(options)
}

export function reconcileDataGridVirtualAdapter(
  adapter: DataGridVirtualAdapter,
  currentState: GridVirtualState,
  nextProjection: DataGridProjection,
): TabularVirtualResult<DataGridVirtualReconciliation> {
  return reconcileGridAdapter(adapter, currentState, nextProjection)
}

export function createDataTreeGridVirtualAdapter(options: DataTreeGridVirtualAdapterOptions): DataTreeGridVirtualAdapter {
  return unwrap(tryCreateDataTreeGridVirtualAdapter(options))
}

export function tryCreateDataTreeGridVirtualAdapter(options: DataTreeGridVirtualAdapterOptions): TabularVirtualResult<DataTreeGridVirtualAdapter> {
  return tryCreateGridAdapter(options)
}

export function reconcileDataTreeGridVirtualAdapter(
  adapter: DataTreeGridVirtualAdapter,
  currentState: GridVirtualState,
  nextProjection: DataTreeGridProjection,
): TabularVirtualResult<DataTreeGridVirtualReconciliation> {
  const result = reconcileGridAdapter(adapter, currentState, nextProjection)
  return result.ok ? success(result.value as DataTreeGridVirtualReconciliation) : result
}

function tryCreateGridAdapter(
  options: DataGridVirtualAdapterOptions | DataTreeGridVirtualAdapterOptions,
): TabularVirtualResult<DataGridVirtualAdapter | DataTreeGridVirtualAdapter> {
  const limits = normalizeLimits(options.limits)
  if (!limits.ok) return limits
  const domain = gridDomain(options.projection, options.rowExtents, options.columnExtents, limits.value)
  if (!domain.ok) return domain
  const state = tryCreatePartitionedTrackGridLayout(domain.value.rows, domain.value.columns, domain.value.regions, {
    maxTracks: limits.value.maxProjectedCells,
    maxRegions: limits.value.maxProjectedCells,
  })
  if (!state.ok) return state
  return success(createGridAdapter(
    options.projection.generation,
    state.value,
    domain.value.shape,
    options.rowExtents,
    options.columnExtents,
    limits.value,
  ))
}

function reconcileGridAdapter(
  adapter: DataGridVirtualAdapter,
  currentState: GridVirtualState,
  nextProjection: DataGridProjection | DataTreeGridProjection,
): TabularVirtualResult<DataGridVirtualReconciliation> {
  const privateState = gridPrivate.get(adapter)
  if (privateState === undefined || !compatibleGridState(adapter.state, currentState)) return generationMismatch(adapter.state.generation, currentState.generation)
  const target = gridDomain(nextProjection, privateState.rowExtents, privateState.columnExtents, privateState.limits)
  if (!target.ok) return target
  const unionRows = boundedTrackUnion(currentState.rows, target.value.rows, currentState.maxTracks)
  const unionColumns = boundedTrackUnion(currentState.columns, target.value.columns, currentState.maxTracks)
  const planned = unionRows === null || unionColumns === null
    ? boundedGridReplacementMutations(currentState, target.value.rows, target.value.columns, target.value.regions)
    : Object.freeze([
        ...(sameTracks(currentState.rows, unionRows) ? [] : [{ type: 'replace-row-tracks' as const, tracks: unionRows }]),
        ...(sameTracks(currentState.columns, unionColumns) ? [] : [{ type: 'replace-column-tracks' as const, tracks: unionColumns }]),
        ...(sameRegions(currentState.regions, target.value.regions) ? [] : [{ type: 'replace-regions' as const, regions: target.value.regions }]),
        ...(sameTracks(unionRows, target.value.rows) ? [] : [{ type: 'replace-row-tracks' as const, tracks: target.value.rows }]),
        ...(sameTracks(unionColumns, target.value.columns) ? [] : [{ type: 'replace-column-tracks' as const, tracks: target.value.columns }]),
      ])
  const mutations: GridVirtualMutation[] = []
  let state = currentState
  for (const mutation of planned) {
    const applied = tryApplyPartitionedTrackGridMutation(state, mutation)
    if (!applied.ok) return applied
    mutations.push(Object.freeze(mutation))
    state = applied.value.state
  }
  const next = createGridAdapter(
    nextProjection.generation,
    state,
    target.value.shape,
    privateState.rowExtents,
    privateState.columnExtents,
    privateState.limits,
  )
  return success(Object.freeze({ expectedVirtualGeneration: currentState.generation, projectionGeneration: nextProjection.generation, mutations: Object.freeze(mutations), state, adapter: next }))
}

function createTableAdapter(
  projectionGeneration: number,
  state: LinearLayoutState<TabularRowID>,
  rowExtents: TabularVirtualExtentPolicy<TabularRowID>,
  limits: TabularVirtualLimits,
): DataTableVirtualAdapter {
  const adapter: DataTableVirtualAdapter = Object.freeze({
    projectionGeneration,
    state,
    strategy: linearLayoutStrategy as DataTableVirtualAdapter['strategy'],
    locateRow: (rowID: TabularRowID) => sequenceLocator(state.domain, rowID),
  })
  tablePrivate.set(adapter, Object.freeze({ rowExtents, limits }))
  return adapter
}

function createGridAdapter(
  projectionGeneration: number,
  state: GridVirtualState,
  shape: GridRegionShape,
  rowExtents: TabularVirtualExtentPolicy<TabularRowID>,
  columnExtents: TabularVirtualExtentPolicy<TabularColumnID>,
  limits: TabularVirtualLimits,
): DataGridVirtualAdapter {
  const rowIndexes = trackIndexes(state.rows)
  const columnIndexes = trackIndexes(state.columns)
  const columnCount = state.columns.size
  const { firstCellRow, rowStarts, spans } = shape
  const adapter: DataGridVirtualAdapter = Object.freeze({
    projectionGeneration,
    state,
    strategy: partitionedTrackGridLayoutStrategy as DataGridVirtualAdapter['strategy'],
    locateRow: (rowID: TabularRowID) => indexedLocator(rowIndexes, rowID),
    locateColumn: (columnID: TabularColumnID) => indexedLocator(columnIndexes, columnID),
    // A covered cell has no region of its own: it is located at the merged cell that covers it.
    locateCell: (requested: TabularCellAddress) => {
      const cell = getTabularCellSpan(spans, requested)?.owner ?? requested
      const rowIndex = rowIndexes.get(cell.rowID)
      const columnIndex = columnIndexes.get(cell.columnID)
      if (rowIndex === undefined || rowIndex < firstCellRow || columnIndex === undefined) return null
      if (rowStarts === null) return Object.freeze({ id: encodeTabularCellID(cell), index: (rowIndex - firstCellRow) * columnCount + columnIndex })
      // The regions before this cell in its row are the row's cells before it, minus the covered ones.
      let covered = 0
      for (const [columnID, span] of spans.cells.get(cell.rowID) ?? []) {
        if (span.owner.rowID === cell.rowID && span.owner.columnID === columnID) continue
        const coveredIndex = columnIndexes.get(columnID)
        if (coveredIndex !== undefined && coveredIndex < columnIndex) covered += 1
      }
      return Object.freeze({ id: encodeTabularCellID(cell), index: rowStarts[rowIndex - firstCellRow]! + columnIndex - covered })
    },
  })
  gridPrivate.set(adapter, Object.freeze({ rowExtents, columnExtents, limits }))
  return adapter
}

function gridDomain(
  projection: DataGridProjection | DataTreeGridProjection,
  rowPolicy: TabularVirtualExtentPolicy<TabularRowID>,
  columnPolicy: TabularVirtualExtentPolicy<TabularColumnID>,
  limits: TabularVirtualLimits,
): TabularVirtualResult<{
  readonly rows: readonly PartitionedTrack<TabularRowID>[]
  readonly columns: readonly PartitionedTrack<TabularColumnID>[]
  readonly regions: readonly PartitionedTrackGridRegion<TabularCellID, TabularRowID, TabularColumnID>[]
  readonly shape: GridRegionShape
}> {
  const projectedRows = projection.rows
  const startColumns = projection.columns.start
  const centerColumns = projection.columns.center
  const endColumns = projection.columns.end
  const rowCount = projectedRows.length
  const columnCount = startColumns.length + centerColumns.length + endColumns.length
  if (rowCount > limits.maxProjectedCells || columnCount > limits.maxProjectedCells) return failure('resource-rejection', 'projected-cell-ceiling-exceeded', 'Track ceiling exceeded.')
  const partitions = Number(startColumns.length > 0) + Number(centerColumns.length > 0) + Number(endColumns.length > 0)
  if (partitions > limits.maxPartitions) return failure('resource-rejection', 'partition-ceiling-exceeded', 'Partition ceiling exceeded.')
  let startRow = 0
  while (columnCount > 0 && startRow < rowCount && projectedRows[startRow]!.cells.length === 0) startRow += 1
  const cellRows = rowCount - startRow
  if (cellRows > 0 && columnCount > Math.floor(limits.maxProjectedCells / cellRows)) return failure('resource-rejection', 'projected-cell-ceiling-exceeded', 'Cell ceiling exceeded.')
  const rowIDs = projectedRows.map((row) => row.rowID)
  const columnIDs = [...startColumns, ...centerColumns, ...endColumns]
  const rows: PartitionedTrack<TabularRowID>[] = []
  for (let index = 0; index < rowIDs.length; index += 1) {
    const id = rowIDs[index]!
    const extent = tryExtentFor(rowPolicy, id, index, 'row')
    if (!extent.ok) return extent
    rows.push(Object.freeze({ id, partition: 'center' as const, extent: extent.value }))
  }
  const columns: PartitionedTrack<TabularColumnID>[] = []
  for (let index = 0; index < columnIDs.length; index += 1) {
    const id = columnIDs[index]!
    const extent = tryExtentFor(columnPolicy, id, index, 'column')
    if (!extent.ok) return extent
    const partition = index < startColumns.length
      ? 'start' as const
      : index < startColumns.length + centerColumns.length
        ? 'center' as const
        : 'end' as const
    columns.push(Object.freeze({ id, partition, extent: extent.value }))
  }
  const regions: PartitionedTrackGridRegion<TabularCellID, TabularRowID, TabularColumnID>[] = []
  // A merged cell is one region over the tracks it spans and the cells it covers have none, so the
  // regions of a row start where the previous row's end. A span-free projection pays only this check.
  const spans = projection.spans
  const rowStarts = spans.count === 0 ? null : new Int32Array(rowCount - startRow + 1)
  for (let rowIndex = startRow; rowIndex < rowCount; rowIndex += 1) {
    const rowID = rowIDs[rowIndex]!
    if (rowStarts !== null) rowStarts[rowIndex - startRow] = regions.length
    const merged = rowStarts === null ? undefined : spans.cells.get(rowID)
    for (const columnID of columnIDs) {
      const span = merged?.get(columnID)
      if (span === undefined) {
        regions.push(Object.freeze({ id: encodeTabularCellID({ rowID, columnID }), row: rowID, column: columnID }))
      } else if (span.owner.rowID === rowID && span.owner.columnID === columnID) {
        regions.push(Object.freeze({
          id: encodeTabularCellID({ rowID, columnID }),
          row: rowID,
          column: columnID,
          ...(span.rows > 1 ? { rowSpan: span.rows } : {}),
          ...(span.columns > 1 ? { columnSpan: span.columns } : {}),
        }))
      }
    }
  }
  if (rowStarts !== null) rowStarts[rowCount - startRow] = regions.length
  return success(Object.freeze({
    rows: Object.freeze(rows),
    columns: Object.freeze(columns),
    regions: Object.freeze(regions),
    shape: Object.freeze({ firstCellRow: startRow, rowStarts, spans }),
  }))
}

function createExtentDomain<ID extends string>(ids: readonly ID[], policy: TabularVirtualExtentPolicy<ID>, maxItems: number, axis: 'row' | 'column') {
  if (policy.kind === 'uniform') return tryCreateUniformExtentIndex(ids.length, policy.extent, { maxItems })
  const extents: Extent[] = []
  for (let index = 0; index < ids.length; index += 1) {
    const extent = tryExtentFor(policy, ids[index]!, index, axis)
    if (!extent.ok) return extent
    extents.push(extent.value)
  }
  return tryCreateExtentIndex(extents, { maxItems })
}

function reconcileLinear(state: LinearLayoutState<TabularRowID>, target: readonly TabularRowID[], policy: TabularVirtualExtentPolicy<TabularRowID>): TabularVirtualResult<{ readonly mutations: readonly LinearPatch<TabularRowID>[]; readonly state: LinearLayoutState<TabularRowID> }> {
  const patches = sparseLinearPatches(state.domain.ids, target)
  if (patches === null) return replaceLinear(state, target, policy)
  const mutations: LinearPatch<TabularRowID>[] = []
  let current = state
  for (const patch of patches) {
    let insertedExtents: readonly Extent[] | undefined
    if (patch.type === 'splice') {
      const extents: Extent[] = []
      for (let index = 0; index < patch.inserted.length; index += 1) {
        const extent = tryExtentFor(policy, patch.inserted[index]!, patch.index + index, 'row')
        if (!extent.ok) return extent
        extents.push(extent.value)
      }
      insertedExtents = Object.freeze(extents)
    }
    const mutation = Object.freeze({ patch: Object.freeze(patch), ...(insertedExtents === undefined ? {} : { insertedExtents }) })
    const applied = tryApplyLinearPatch(current, mutation)
    if (!applied.ok) return applied
    mutations.push(mutation)
    current = applied.value.state
  }
  return success(Object.freeze({ mutations: Object.freeze(mutations), state: current }))
}

function sparseLinearPatches(current: readonly TabularRowID[], target: readonly TabularRowID[]): readonly SequencePatch<TabularRowID>[] | null {
  if (sameIDs(current, target)) return Object.freeze([])
  const rotation = rotationPatch(current, target)
  if (rotation !== null) return Object.freeze([rotation])
  const working = [...current]
  const targetSet = new Set(target)
  const patches: SequencePatch<TabularRowID>[] = []
  for (let index = working.length - 1; index >= 0; index -= 1) {
    if (targetSet.has(working[index]!)) continue
    patches.push(Object.freeze({ type: 'splice', index, deleteCount: 1, inserted: Object.freeze([]) }))
    if (patches.length > SPARSE_PATCH_BUDGET) return null
    working.splice(index, 1)
  }
  for (let index = 0; index < target.length; index += 1) {
    if (working[index] === target[index]) continue
    const found = working.indexOf(target[index]!, index + 1)
    const patch: SequencePatch<TabularRowID> = found >= 0
      ? Object.freeze({ type: 'move', from: found, to: index, count: 1 })
      : Object.freeze({ type: 'splice', index, deleteCount: 0, inserted: Object.freeze([target[index]!]) })
    patches.push(patch)
    if (patches.length > SPARSE_PATCH_BUDGET) return null
    if (found >= 0) working.splice(index, 0, working.splice(found, 1)[0]!)
    else working.splice(index, 0, target[index]!)
  }
  return Object.freeze(patches)
}

function rotationPatch(current: readonly TabularRowID[], target: readonly TabularRowID[]): SequencePatch<TabularRowID> | null {
  if (current.length !== target.length || current.length < 2) return null
  const offset = current.indexOf(target[0]!)
  if (offset <= 0) return null
  for (let index = 0; index < target.length; index += 1) {
    if (target[index] !== current[(offset + index) % current.length]) return null
  }
  return Object.freeze({ type: 'move', from: 0, to: current.length - offset, count: offset })
}

function replaceLinear(state: LinearLayoutState<TabularRowID>, target: readonly TabularRowID[], policy: TabularVirtualExtentPolicy<TabularRowID>): TabularVirtualResult<{ readonly mutations: readonly LinearPatch<TabularRowID>[]; readonly state: LinearLayoutState<TabularRowID> }> {
  const previousExtents = state.extents.slice(0, state.domain.size)
  if (previousExtents === null) return failure('transition-rejection', 'virtual-layout-inserted-extents-mismatch', 'Current Virtual extents cannot be read for replacement.')
  const insertedExtents: Extent[] = []
  for (let index = 0; index < target.length; index += 1) {
    const previousIndex = state.domain.indexOf(target[index]!)
    if (previousIndex !== null) {
      insertedExtents.push(previousExtents[previousIndex]!)
      continue
    }
    const extent = tryExtentFor(policy, target[index]!, index, 'row')
    if (!extent.ok) return extent
    insertedExtents.push(extent.value)
  }
  const mutation: LinearPatch<TabularRowID> = Object.freeze({
    patch: Object.freeze({ type: 'splice', index: 0, deleteCount: state.domain.size, inserted: Object.freeze([...target]) }),
    insertedExtents: Object.freeze(insertedExtents),
  })
  const applied = tryApplyLinearPatch(state, mutation)
  if (!applied.ok) return applied
  return success(Object.freeze({ mutations: Object.freeze([mutation]), state: applied.value.state }))
}

function preflightTableRows(rowCount: number, maxProjectedCells: number): TabularVirtualResult<true> {
  return rowCount <= maxProjectedCells
    ? success(true)
    : failure('resource-rejection', 'item-ceiling-exceeded', 'Sequence exceeds maxItems.', { size: rowCount, maxItems: maxProjectedCells })
}

function normalizeLimits(input: Partial<TabularVirtualLimits> | undefined): TabularVirtualResult<TabularVirtualLimits> {
  let limits: TabularVirtualLimits
  try {
    limits = Object.freeze({ ...DEFAULT_LIMITS, ...input })
  } catch {
    return failure('construction', 'invalid-max-items', 'Virtual adapter ceilings must be readable.')
  }
  for (const [key, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value <= 0) return failure('construction', 'invalid-max-items', 'Virtual adapter ceilings must be positive safe integers.', { key, value })
  }
  return success(limits)
}

function compatibleLinearState(expected: LinearLayoutState<TabularRowID>, current: LinearLayoutState<TabularRowID>): boolean {
  return current.generation >= expected.generation
    && expected.axis === current.axis
    && expected.flow === current.flow
    && expected.gap === current.gap
    && expected.crossOffset === current.crossOffset
    && expected.crossExtent === current.crossExtent
    && sameIDs(expected.domain.ids, current.domain.ids)
}

function compatibleGridState(expected: GridVirtualState, current: GridVirtualState): boolean {
  return current.generation >= expected.generation
    && sameTracks(expected.rows, current.rows)
    && sameTracks(expected.columns, current.columns)
    && sameRegions(expected.regions, current.regions)
}

type TrackSource<ID extends string> = readonly PartitionedTrack<ID>[] | VirtualIndexedView<PartitionedTrack<ID>>

function boundedTrackUnion<ID extends string>(
  current: TrackSource<ID>,
  target: readonly PartitionedTrack<ID>[],
  maxTracks: number,
): readonly PartitionedTrack<ID>[] | null {
  const targetMap = new Map(target.map((track) => [track.id, track]))
  const currentIDs = new Set<ID>()
  const output: PartitionedTrack<ID>[] = []
  for (const track of iterateTracks(current)) {
    currentIDs.add(track.id)
    output.push(targetMap.get(track.id) ?? track)
  }
  for (const track of target) {
    if (currentIDs.has(track.id)) continue
    if (output.length === maxTracks) return null
    output.push(track)
  }
  return Object.freeze(output)
}

function boundedGridReplacementMutations(
  current: GridVirtualState,
  targetRows: readonly PartitionedTrack<TabularRowID>[],
  targetColumns: readonly PartitionedTrack<TabularColumnID>[],
  targetRegions: readonly PartitionedTrackGridRegion<TabularCellID, TabularRowID, TabularColumnID>[],
): readonly GridVirtualMutation[] {
  const rowsChanged = !sameTracks(current.rows, targetRows)
  const columnsChanged = !sameTracks(current.columns, targetColumns)
  if (!rowsChanged && !columnsChanged) {
    return sameRegions(current.regions, targetRegions)
      ? Object.freeze([])
      : Object.freeze([{ type: 'replace-regions', regions: targetRegions }])
  }
  const targetRowIDs = new Set(targetRows.map((track) => track.id))
  const targetColumnIDs = new Set(targetColumns.map((track) => track.id))
  const bridgeRegions = Object.freeze(current.regions.filter((region) => (
    targetRowIDs.has(region.row) && targetColumnIDs.has(region.column)
  )))
  return Object.freeze([
    ...(sameRegions(current.regions, bridgeRegions) ? [] : [{ type: 'replace-regions' as const, regions: bridgeRegions }]),
    ...(rowsChanged ? [{ type: 'replace-row-tracks' as const, tracks: targetRows }] : []),
    ...(columnsChanged ? [{ type: 'replace-column-tracks' as const, tracks: targetColumns }] : []),
    ...(sameRegions(bridgeRegions, targetRegions) ? [] : [{ type: 'replace-regions' as const, regions: targetRegions }]),
  ])
}

function sameTracks<ID extends string>(left: TrackSource<ID>, right: TrackSource<ID>): boolean {
  if (trackSize(left) !== trackSize(right)) return false
  const leftValues = iterateTracks(left)
  const rightValues = iterateTracks(right)
  while (true) {
    const leftValue = leftValues.next()
    const rightValue = rightValues.next()
    if (leftValue.done || rightValue.done) return leftValue.done === rightValue.done
    if (leftValue.value.id !== rightValue.value.id || leftValue.value.partition !== rightValue.value.partition) return false
  }
}

function trackIndexes<ID extends string>(tracks: VirtualIndexedView<PartitionedTrack<ID>>): ReadonlyMap<ID, number> {
  const indexes = new Map<ID, number>()
  tracks.forEach((track, index) => indexes.set(track.id, index))
  return indexes
}

function trackSize<ID extends string>(tracks: TrackSource<ID>): number {
  return Array.isArray(tracks) ? tracks.length : (tracks as VirtualIndexedView<PartitionedTrack<ID>>).size
}

function iterateTracks<ID extends string>(tracks: TrackSource<ID>): IterableIterator<PartitionedTrack<ID>> {
  return Array.isArray(tracks)
    ? tracks.values()
    : (tracks as VirtualIndexedView<PartitionedTrack<ID>>).iterate()
}

function sameRegions(left: readonly PartitionedTrackGridRegion[], right: readonly PartitionedTrackGridRegion[]): boolean {
  return left.length === right.length && left.every((region, index) => {
    const other = right[index]
    return region.id === other?.id && region.row === other.row && region.column === other.column
      && region.rowSpan === other.rowSpan && region.columnSpan === other.columnSpan
  })
}

function sameIDs(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

function sequenceLocator<ID extends string>(sequence: { indexOf(id: ID): number | null }, id: ID): TabularVirtualLocator<ID> | null {
  const index = sequence.indexOf(id)
  return index === null ? null : Object.freeze({ id, index })
}

function indexedLocator<ID extends string>(indexes: ReadonlyMap<ID, number>, id: ID): TabularVirtualLocator<ID> | null {
  const index = indexes.get(id)
  return index === undefined ? null : Object.freeze({ id, index })
}

function tryExtentFor<ID extends string>(policy: TabularVirtualExtentPolicy<ID>, id: ID, index: number, axis: 'row' | 'column'): TabularVirtualResult<Extent> {
  if (policy.kind === 'uniform') return success(policy.extent)
  try {
    return success(policy.getExtent(id, index))
  } catch (error) {
    return failure('transition-rejection', 'extent-policy-failed', 'Tabular Virtual extent policy threw.', {
      axis,
      id,
      index,
      message: error instanceof Error ? error.message : String(error),
    })
  }
}

function success<T>(value: T): TabularVirtualResult<T> { return { ok: true, value } }
function failure<T>(errorClass: 'construction' | 'transition-rejection' | 'resource-rejection', code: TabularVirtualErrorCode, message: string, details?: Readonly<Record<string, unknown>>): TabularVirtualResult<T> {
  return { ok: false, error: Object.freeze({ class: errorClass, code, message, ...(details === undefined ? {} : { details }) }) }
}
function generationMismatch<T>(expected: number, actual: number): TabularVirtualResult<T> {
  return failure('transition-rejection', 'virtual-generation-mismatch', 'Current Virtual state does not descend from the adapter state.', { expectedMinimumGeneration: expected, actualGeneration: actual })
}
