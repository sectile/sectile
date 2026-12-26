import type { Result } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import { tryCreateSequence, type SequencePatch } from '@sectile/core/sequence'
import type { VirtualErrorCode } from '@sectile/virtual'
import { tryCreateExtentIndex, tryCreateUniformExtentIndex, type Extent } from '@sectile/virtual/extent-index'
import {
  linearLayoutStrategy,
  linearRectAt,
  tryApplyLinearPatch,
  tryCreateLinearLayout,
  type LinearMeasurement,
  type LinearLayoutState,
  type LinearPatch,
} from '@sectile/virtual/linear-layout'
import type { VirtualLayoutPlan, VirtualLayoutStrategy } from '@sectile/virtual/layout'
import type { DataGridProjection } from './profiles/data-grid.js'
import type { DataTableProjection } from './profiles/data-table.js'
import type { DataTreeGridProjection } from './profiles/data-tree-grid.js'
import { getTabularCellSpan, getTabularRowKey } from './model/model.js'
import type {
  TabularCellAddress,
  TabularColumnID,
  TabularErrorCode,
  TabularProjectedRow,
  TabularRowID,
  TabularSpanProjection,
} from './tabular.contracts.js'

export type TabularVirtualErrorCode = TabularErrorCode | VirtualErrorCode | 'extent-policy-failed' | 'virtual-generation-mismatch'
export type TabularVirtualResult<T> = Result<T, TabularVirtualErrorCode>

export interface TabularVirtualLimits {
  /** Entries of the projected rows: rows, details and gaps. Retained window rows are bounded far below it. */
  readonly maxRowEntries: number
  readonly maxColumns: number
}

/** The extent of each id before it is measured: one value, or a function of the id and its position. */
export type TabularVirtualExtentPolicy<ID extends string> =
  | { readonly kind: 'uniform'; readonly extent: Extent }
  | { readonly kind: 'by-id'; readonly getExtent: (id: ID, index: number) => Extent }

/**
 * What a projected row entry occupies before it is measured. `row` is a loaded row, `detail` an open
 * detail (defaults to `row`) and `gapRow` one row of an unloaded range, which a gap multiplies by its
 * count; the open end of an unknown total counts `openGapRows` rows. An entry measured in the DOM
 * keeps the measured extent for as long as its key stays in the projection.
 */
export interface TabularVirtualEntryExtents {
  readonly kind: 'entries'
  readonly row: Extent
  readonly detail?: Extent
  readonly gapRow?: Extent
  readonly openGapRows?: number
}

export type TabularVirtualRowExtents = TabularVirtualExtentPolicy<TabularRowID> | TabularVirtualEntryExtents

export interface TabularVirtualLocator<ID extends string> {
  readonly id: ID
  readonly index: number
}

export interface DataTableVirtualAdapterOptions {
  readonly projection: DataTableProjection
  readonly rowExtents: TabularVirtualRowExtents
  /** The inline size the rows span; unbounded by default, which is what a table that scrolls on both axes needs. */
  readonly crossExtent?: number
  readonly limits?: Partial<TabularVirtualLimits>
}

export interface DataGridVirtualAdapterOptions {
  readonly projection: DataGridProjection
  readonly rowExtents: TabularVirtualRowExtents
  /** The inline size of each column, start, center and end in the projection's order. */
  readonly columnExtents: TabularVirtualExtentPolicy<TabularColumnID>
  readonly limits?: Partial<TabularVirtualLimits>
}

export interface DataTreeGridVirtualAdapterOptions {
  readonly projection: DataTreeGridProjection
  readonly rowExtents: TabularVirtualRowExtents
  readonly columnExtents: TabularVirtualExtentPolicy<TabularColumnID>
  readonly limits?: Partial<TabularVirtualLimits>
}

/** The layout state of the projected entries of a table or grid, in the order of the projection. */
export type RowLayoutState = LinearLayoutState<TabularRowID>
type ColumnLayoutState = LinearLayoutState<TabularColumnID>
type RowStrategy = VirtualLayoutStrategy<RowLayoutState, TabularRowID, LinearMeasurement, LinearPatch<TabularRowID>>
type ColumnStrategy = VirtualLayoutStrategy<ColumnLayoutState, TabularColumnID, LinearMeasurement, LinearPatch<TabularColumnID>>

/**
 * The layout of a projection's rows: one Linear entry for each row, detail and gap of the projection,
 * so its size follows what is loaded and not the total. A gap is one tall entry for the rows it stands for.
 */
export interface DataTableVirtualAdapter {
  readonly projectionGeneration: number
  readonly state: RowLayoutState
  readonly strategy: RowStrategy
  /** Finds a row by ID, a detail by `detail:${parentRowID}` or a gap by `gap:${start}:${count}`. */
  locateRow(rowID: TabularRowID): TabularVirtualLocator<TabularRowID> | null
}

/** The rows and columns of a grid as two Linear layouts; a cell is placed by the pair of its row and column. */
export interface DataGridVirtualState {
  readonly rows: RowLayoutState
  readonly columns: ColumnLayoutState
}

export interface DataGridVirtualAdapter {
  readonly projectionGeneration: number
  readonly state: DataGridVirtualState
  readonly rowStrategy: RowStrategy
  readonly columnStrategy: ColumnStrategy
  /** How many columns each partition holds; start and end columns are never virtualized. */
  readonly partitions: { readonly start: number; readonly center: number; readonly end: number }
  locateRow(rowID: TabularRowID): TabularVirtualLocator<TabularRowID> | null
  locateColumn(columnID: TabularColumnID): TabularVirtualLocator<TabularColumnID> | null
  /** A covered cell is located at the merged cell that covers it; null when the row or column is not projected. */
  locateCell(cell: TabularCellAddress): TabularVirtualCell | null
}

export interface TabularVirtualCell {
  readonly cell: TabularCellAddress
  readonly rowIndex: number
  readonly columnIndex: number
}

export interface DataTreeGridVirtualAdapter extends DataGridVirtualAdapter {}

export interface DataTableVirtualReconciliation {
  readonly expectedVirtualGeneration: number
  readonly projectionGeneration: number
  readonly mutations: readonly LinearPatch<TabularRowID>[]
  readonly state: RowLayoutState
  readonly adapter: DataTableVirtualAdapter
}

export interface DataGridVirtualReconciliation {
  readonly expectedVirtualGeneration: number
  readonly projectionGeneration: number
  readonly rowMutations: readonly LinearPatch<TabularRowID>[]
  readonly columnMutations: readonly LinearPatch<TabularColumnID>[]
  readonly state: DataGridVirtualState
  readonly adapter: DataGridVirtualAdapter
}

export interface DataTreeGridVirtualReconciliation extends Omit<DataGridVirtualReconciliation, 'adapter'> {
  readonly adapter: DataTreeGridVirtualAdapter
}

interface TablePrivate {
  readonly rowExtents: TabularVirtualRowExtents
  readonly limits: TabularVirtualLimits
}

interface GridPrivate extends TablePrivate {
  readonly columnExtents: TabularVirtualExtentPolicy<TabularColumnID>
  readonly spans: TabularSpanProjection
  readonly rows: DataTableVirtualAdapter
}

const tablePrivate = new WeakMap<DataTableVirtualAdapter, TablePrivate>()
const gridPrivate = new WeakMap<DataGridVirtualAdapter, GridPrivate>()
const DEFAULT_LIMITS: TabularVirtualLimits = Object.freeze({ maxRowEntries: 1_000_000, maxColumns: 100_000 })
const SPARSE_PATCH_BUDGET = 32
const DEFAULT_OPEN_GAP_ROWS = 32
// A layout keeps the cross axis it is given; placements outside it are not planned. A table or grid
// scrolls on both axes, and each layout plans one of them, so the other is unbounded for it.
const UNBOUNDED_CROSS_EXTENT = 2 ** 40

/**
 * A layout key for a projected entry. A gap includes its count, because a gap that grows or shrinks is a
 * different extent and not a measured row; a detail is measured as a variable-extent row through its key,
 * and the adapter lays it out as an ordinary row of the viewport. A host that renders the entries of a
 * window finds an entry's slot by this key.
 */
export function getTabularVirtualRowKey(row: TabularProjectedRow): TabularRowID {
  return row.kind === 'gap' ? `gap:${row.start}:${row.count ?? 'open'}` : row.kind === 'detail' ? `detail:${row.parentRowID}` : getTabularRowKey(row.id)
}

/** The row an entry's key stands for; null for a detail and a gap. */
function rowIDOfKey(key: string): TabularRowID | null {
  return key.startsWith('row:') ? key.slice(4) : key.startsWith('detail:') || key.startsWith('gap:') ? null : key
}

/** Where the entry of a row is, or else the detail or gap with this key. */
function entryLocator(state: RowLayoutState, id: TabularRowID): TabularVirtualLocator<TabularRowID> | null {
  return sequenceLocator(state.domain, getTabularRowKey(id)) ?? sequenceLocator(state.domain, id)
}

export function createDataTableVirtualAdapter(options: DataTableVirtualAdapterOptions): DataTableVirtualAdapter {
  return unwrap(tryCreateDataTableVirtualAdapter(options))
}

export function tryCreateDataTableVirtualAdapter(options: DataTableVirtualAdapterOptions): TabularVirtualResult<DataTableVirtualAdapter> {
  const limits = normalizeLimits(options.limits)
  if (!limits.ok) return limits
  return tryCreateRowAdapter(options.projection.generation, options.projection.rows, options.rowExtents, options.crossExtent ?? UNBOUNDED_CROSS_EXTENT, limits.value)
}

export function reconcileDataTableVirtualAdapter(
  adapter: DataTableVirtualAdapter,
  currentState: RowLayoutState,
  nextProjection: DataTableProjection,
): TabularVirtualResult<DataTableVirtualReconciliation> {
  const privateState = tablePrivate.get(adapter)
  if (privateState === undefined || !compatibleLinearState(adapter.state, currentState)) return generationMismatch(adapter.state.generation, currentState.generation)
  const reconciled = reconcileRows(currentState, nextProjection.rows, privateState)
  if (!reconciled.ok) return reconciled
  const next = createRowAdapter(nextProjection.generation, reconciled.value.state, privateState.rowExtents, privateState.limits)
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
  currentState: DataGridVirtualState,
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
  currentState: DataGridVirtualState,
  nextProjection: DataTreeGridProjection,
): TabularVirtualResult<DataTreeGridVirtualReconciliation> {
  const result = reconcileGridAdapter(adapter, currentState, nextProjection)
  return result.ok ? success(result.value as DataTreeGridVirtualReconciliation) : result
}

function tryCreateRowAdapter(
  projectionGeneration: number,
  entries: readonly TabularProjectedRow[],
  extents: TabularVirtualRowExtents,
  crossExtent: number,
  limits: TabularVirtualLimits,
): TabularVirtualResult<DataTableVirtualAdapter> {
  if (entries.length > limits.maxRowEntries) return failure('resource-rejection', 'item-ceiling-exceeded', 'Sequence exceeds maxItems.', { size: entries.length, maxItems: limits.maxRowEntries })
  const ids = entries.map(getTabularVirtualRowKey)
  const sequence = tryCreateSequence(ids, { maxItems: limits.maxRowEntries })
  if (!sequence.ok) return sequence
  const index = createRowExtentIndex(entries, ids, extents, limits.maxRowEntries)
  if (!index.ok) return index
  const state = tryCreateLinearLayout(sequence.value, index.value, { axis: 'vertical', crossExtent })
  if (!state.ok) return state
  return success(createRowAdapter(projectionGeneration, state.value, extents, limits))
}

function tryCreateGridAdapter(
  options: DataGridVirtualAdapterOptions | DataTreeGridVirtualAdapterOptions,
): TabularVirtualResult<DataGridVirtualAdapter | DataTreeGridVirtualAdapter> {
  const limits = normalizeLimits(options.limits)
  if (!limits.ok) return limits
  const { projection } = options
  const ceiling = gridCeiling(projection, limits.value)
  if (ceiling !== null) return ceiling
  const rows = tryCreateRowAdapter(projection.generation, projection.rows.map((entry) => entry.row), options.rowExtents, UNBOUNDED_CROSS_EXTENT, limits.value)
  if (!rows.ok) return rows
  const ids = orderedColumns(projection)
  const columns = tryCreateColumnLayout(ids, options.columnExtents, limits.value.maxColumns)
  if (!columns.ok) return columns
  return success(createGridAdapter(projection.generation, { rows: rows.value.state, columns: columns.value }, projection, rows.value, options.rowExtents, options.columnExtents, limits.value))
}

function reconcileGridAdapter(
  adapter: DataGridVirtualAdapter,
  currentState: DataGridVirtualState,
  nextProjection: DataGridProjection | DataTreeGridProjection,
): TabularVirtualResult<DataGridVirtualReconciliation> {
  const privateState = gridPrivate.get(adapter)
  if (privateState === undefined || !compatibleLinearState(adapter.state.rows, currentState.rows) || !compatibleLinearState(adapter.state.columns, currentState.columns)) {
    return generationMismatch(adapter.state.rows.generation, currentState.rows.generation)
  }
  const ceiling = gridCeiling(nextProjection, privateState.limits)
  if (ceiling !== null) return ceiling
  const rows = reconcileRows(currentState.rows, nextProjection.rows.map((entry) => entry.row), privateState)
  if (!rows.ok) return rows
  const ids = orderedColumns(nextProjection)
  const columns = reconcileLinear(currentState.columns, ids, (id, index) => tryExtentFor(privateState.columnExtents, id, index, 'column'), 'column')
  if (!columns.ok) return columns
  const state = Object.freeze({ rows: rows.value.state, columns: columns.value.state })
  const rowAdapter = createRowAdapter(nextProjection.generation, rows.value.state, privateState.rowExtents, privateState.limits)
  const next = createGridAdapter(nextProjection.generation, state, nextProjection, rowAdapter, privateState.rowExtents, privateState.columnExtents, privateState.limits)
  return success(Object.freeze({
    expectedVirtualGeneration: currentState.rows.generation,
    projectionGeneration: nextProjection.generation,
    rowMutations: rows.value.mutations,
    columnMutations: columns.value.mutations,
    state,
    adapter: next,
  }))
}

function createRowAdapter(
  projectionGeneration: number,
  state: RowLayoutState,
  rowExtents: TabularVirtualRowExtents,
  limits: TabularVirtualLimits,
): DataTableVirtualAdapter {
  const adapter: DataTableVirtualAdapter = Object.freeze({
    projectionGeneration,
    state,
    strategy: linearLayoutStrategy as RowStrategy,
    locateRow: (rowID: TabularRowID) => entryLocator(state, rowID),
  })
  tablePrivate.set(adapter, Object.freeze({ rowExtents, limits }))
  return adapter
}

function createGridAdapter(
  projectionGeneration: number,
  state: DataGridVirtualState,
  projection: DataGridProjection | DataTreeGridProjection,
  rows: DataTableVirtualAdapter,
  rowExtents: TabularVirtualRowExtents,
  columnExtents: TabularVirtualExtentPolicy<TabularColumnID>,
  limits: TabularVirtualLimits,
): DataGridVirtualAdapter {
  const { spans } = projection
  const adapter: DataGridVirtualAdapter = Object.freeze({
    projectionGeneration,
    state,
    rowStrategy: linearLayoutStrategy as RowStrategy,
    columnStrategy: linearLayoutStrategy as unknown as ColumnStrategy,
    partitions: Object.freeze({ start: projection.columns.start.length, center: projection.columns.center.length, end: projection.columns.end.length }),
    locateRow: (rowID: TabularRowID) => entryLocator(state.rows, rowID),
    locateColumn: (columnID: TabularColumnID) => sequenceLocator(state.columns.domain, columnID),
    // A covered cell has no place of its own: it is located at the merged cell that covers it.
    locateCell: (requested: TabularCellAddress) => {
      const cell = getTabularCellSpan(spans, requested)?.owner ?? requested
      const rowIndex = state.rows.domain.indexOf(getTabularRowKey(cell.rowID))
      const columnIndex = state.columns.domain.indexOf(cell.columnID)
      // A row without cells, such as a context-only group, holds no cell to locate.
      return rowIndex === null || columnIndex === null || projection.rows[rowIndex]!.cells.length === 0 ? null : Object.freeze({ cell: Object.freeze({ rowID: cell.rowID, columnID: cell.columnID }), rowIndex, columnIndex })
    },
  })
  gridPrivate.set(adapter, Object.freeze({ rowExtents, columnExtents, limits, spans, rows }))
  return adapter
}

/** The ceilings are checked on lengths alone, before a row or column is read. */
function gridCeiling(projection: Pick<DataGridProjection, 'rows' | 'columns'>, limits: TabularVirtualLimits): TabularVirtualResult<never> | null {
  if (projection.rows.length > limits.maxRowEntries) return failure('resource-rejection', 'item-ceiling-exceeded', 'Sequence exceeds maxItems.', { size: projection.rows.length, maxItems: limits.maxRowEntries })
  const columns = projection.columns.start.length + projection.columns.center.length + projection.columns.end.length
  return columns > limits.maxColumns ? failure('resource-rejection', 'item-ceiling-exceeded', 'Sequence exceeds maxItems.', { size: columns, maxItems: limits.maxColumns }) : null
}

function orderedColumns(projection: Pick<DataGridProjection, 'columns'>): readonly TabularColumnID[] {
  const { start, center, end } = projection.columns
  return Object.freeze([...start, ...center, ...end])
}

function tryCreateColumnLayout(
  ids: readonly TabularColumnID[],
  policy: TabularVirtualExtentPolicy<TabularColumnID>,
  maxItems: number,
): TabularVirtualResult<ColumnLayoutState> {
  const sequence = tryCreateSequence(ids, { maxItems })
  if (!sequence.ok) return sequence
  const extents = createExtentDomain(ids, (id, index) => tryExtentFor(policy, id, index, 'column'), policy.kind === 'uniform' ? policy.extent : null, maxItems)
  if (!extents.ok) return extents
  return tryCreateLinearLayout(sequence.value, extents.value, { axis: 'horizontal', crossExtent: UNBOUNDED_CROSS_EXTENT })
}

function createRowExtentIndex(
  entries: readonly TabularProjectedRow[],
  keys: readonly TabularRowID[],
  policy: TabularVirtualRowExtents,
  maxItems: number,
) {
  if (policy.kind === 'uniform') return tryCreateUniformExtentIndex(keys.length, policy.extent, { maxItems })
  return createExtentDomain(keys, entryExtentSource(entries, keys, policy), null, maxItems)
}

function createExtentDomain<ID extends string>(
  ids: readonly ID[],
  extentOf: (id: ID, index: number) => TabularVirtualResult<Extent>,
  uniform: Extent | null,
  maxItems: number,
) {
  if (uniform !== null) return tryCreateUniformExtentIndex(ids.length, uniform, { maxItems })
  const extents: Extent[] = []
  for (let index = 0; index < ids.length; index += 1) {
    const extent = extentOf(ids[index]!, index)
    if (!extent.ok) return extent
    extents.push(extent.value)
  }
  return tryCreateExtentIndex(extents, { maxItems })
}

/** An entry's extent by key, from the entries of the projection the keys were built from. */
function entryExtentSource(
  entries: readonly TabularProjectedRow[],
  keys: readonly TabularRowID[],
  policy: TabularVirtualRowExtents,
): (id: TabularRowID, index: number) => TabularVirtualResult<Extent> {
  if (policy.kind !== 'entries') return (key, index) => tryExtentFor(policy, rowIDOfKey(key) ?? key, index, 'row')
  let byKey: Map<TabularRowID, TabularProjectedRow> | null = null
  return (id, index) => {
    // A key at its own position needs no lookup; an inserted key is found once through a map of the entries.
    let entry = keys[index] === id ? entries[index] : undefined
    if (entry === undefined) {
      if (byKey === null) {
        byKey = new Map()
        for (let position = 0; position < entries.length; position += 1) byKey.set(keys[position]!, entries[position]!)
      }
      entry = byKey.get(id)
    }
    return success(entryExtent(policy, entry))
  }
}

function entryExtent(policy: TabularVirtualEntryExtents, entry: TabularProjectedRow | undefined): Extent {
  if (entry?.kind === 'gap') {
    const unit = policy.gapRow ?? policy.row
    return Object.freeze({ kind: 'estimated' as const, value: extentSize(unit) * Math.max(1, entry.count ?? policy.openGapRows ?? DEFAULT_OPEN_GAP_ROWS) })
  }
  return entry?.kind === 'detail' ? policy.detail ?? policy.row : policy.row
}

function reconcileRows(
  state: RowLayoutState,
  entries: readonly TabularProjectedRow[],
  privateState: TablePrivate,
): TabularVirtualResult<{ readonly mutations: readonly LinearPatch<TabularRowID>[]; readonly state: RowLayoutState }> {
  if (entries.length > privateState.limits.maxRowEntries) return failure('resource-rejection', 'item-ceiling-exceeded', 'Sequence exceeds maxItems.', { size: entries.length, maxItems: privateState.limits.maxRowEntries })
  const target = entries.map(getTabularVirtualRowKey)
  return reconcileLinear(state, target, entryExtentSource(entries, target, privateState.rowExtents), 'row')
}

function reconcileLinear<ID extends string>(
  state: LinearLayoutState<ID>,
  target: readonly ID[],
  extentOf: (id: ID, index: number) => TabularVirtualResult<Extent>,
  axis: 'row' | 'column',
): TabularVirtualResult<{ readonly mutations: readonly LinearPatch<ID>[]; readonly state: LinearLayoutState<ID> }> {
  const patches = sparseLinearPatches(state.domain, target)
  if (patches === null) return replaceLinear(state, target, extentOf, axis)
  const mutations: LinearPatch<ID>[] = []
  let current = state
  for (const patch of patches) {
    let insertedExtents: readonly Extent[] | undefined
    if (patch.type === 'splice') {
      const extents: Extent[] = []
      for (let index = 0; index < patch.inserted.length; index += 1) {
        const extent = extentOf(patch.inserted[index]!, patch.index + index)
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

function sparseLinearPatches<ID extends string>(domain: LinearLayoutState<ID>['domain'], target: readonly ID[]): readonly SequencePatch<ID>[] | null {
  const current = domain.ids
  if (sameIDs(current, target)) return Object.freeze([])
  const rotation = rotationPatch(current, target)
  if (rotation !== null) return Object.freeze([rotation])
  const targetSet = new Set(target)
  const runs = runPatches(current, target, targetSet, domain)
  if (runs !== undefined) return runs
  const working = [...current]
  const patches: SequencePatch<ID>[] = []
  for (let index = working.length - 1; index >= 0; index -= 1) {
    if (targetSet.has(working[index]!)) continue
    patches.push(Object.freeze({ type: 'splice', index, deleteCount: 1, inserted: Object.freeze([]) }))
    if (patches.length > SPARSE_PATCH_BUDGET) return null
    working.splice(index, 1)
  }
  for (let index = 0; index < target.length; index += 1) {
    if (working[index] === target[index]) continue
    const found = working.indexOf(target[index]!, index + 1)
    const patch: SequencePatch<ID> = found >= 0
      ? Object.freeze({ type: 'move', from: found, to: index, count: 1 })
      : Object.freeze({ type: 'splice', index, deleteCount: 0, inserted: Object.freeze([target[index]!]) })
    patches.push(patch)
    if (patches.length > SPARSE_PATCH_BUDGET) return null
    if (found >= 0) working.splice(index, 0, working.splice(found, 1)[0]!)
    else working.splice(index, 0, target[index]!)
  }
  return Object.freeze(patches)
}

// One splice per run of removed and added IDs while the shared IDs keep their order: a block that replaces a gap is one patch.
function runPatches<ID extends string>(current: readonly ID[], target: readonly ID[], kept: ReadonlySet<ID>, domain: LinearLayoutState<ID>['domain']): readonly SequencePatch<ID>[] | null | undefined {
  const patches: SequencePatch<ID>[] = []
  for (let from = 0, to = 0; from < current.length || to < target.length;) {
    if (current[from] === target[to]) { from++; to++; continue }
    const removed = from, added = to
    while (from < current.length && !kept.has(current[from]!)) from++
    while (to < target.length && domain.indexOf(target[to]!) === null) to++
    if (from === removed && to === added) return undefined
    if (patches.push({ type: 'splice', index: added, deleteCount: from - removed, inserted: Object.freeze(target.slice(added, to)) }) > SPARSE_PATCH_BUDGET) return null
  }
  return patches
}

function rotationPatch<ID extends string>(current: readonly ID[], target: readonly ID[]): SequencePatch<ID> | null {
  if (current.length !== target.length || current.length < 2) return null
  const offset = current.indexOf(target[0]!)
  if (offset <= 0) return null
  for (let index = 0; index < target.length; index += 1) {
    if (target[index] !== current[(offset + index) % current.length]) return null
  }
  return Object.freeze({ type: 'move', from: 0, to: current.length - offset, count: offset })
}

function replaceLinear<ID extends string>(
  state: LinearLayoutState<ID>,
  target: readonly ID[],
  extentOf: (id: ID, index: number) => TabularVirtualResult<Extent>,
  axis: 'row' | 'column',
): TabularVirtualResult<{ readonly mutations: readonly LinearPatch<ID>[]; readonly state: LinearLayoutState<ID> }> {
  const previousExtents = state.extents.slice(0, state.domain.size)
  if (previousExtents === null) return failure('transition-rejection', 'virtual-layout-inserted-extents-mismatch', `Current Virtual ${axis} extents cannot be read for replacement.`)
  const insertedExtents: Extent[] = []
  for (let index = 0; index < target.length; index += 1) {
    const previousIndex = state.domain.indexOf(target[index]!)
    if (previousIndex !== null) {
      insertedExtents.push(previousExtents[previousIndex]!)
      continue
    }
    const extent = extentOf(target[index]!, index)
    if (!extent.ok) return extent
    insertedExtents.push(extent.value)
  }
  const mutation: LinearPatch<ID> = Object.freeze({
    patch: Object.freeze({ type: 'splice', index: 0, deleteCount: state.domain.size, inserted: Object.freeze([...target]) }),
    insertedExtents: Object.freeze(insertedExtents),
  })
  const applied = tryApplyLinearPatch(state, mutation)
  if (!applied.ok) return applied
  return success(Object.freeze({ mutations: Object.freeze([mutation]), state: applied.value.state }))
}

function normalizeLimits(input: Partial<TabularVirtualLimits> | undefined): TabularVirtualResult<TabularVirtualLimits> {
  let limits: TabularVirtualLimits
  try {
    // A key written as undefined leaves the default in place.
    limits = Object.freeze({ ...DEFAULT_LIMITS, ...Object.fromEntries(Object.entries(input ?? {}).filter(([, value]) => value !== undefined)) })
  } catch {
    return failure('construction', 'invalid-max-items', 'Virtual adapter ceilings must be readable.')
  }
  for (const [key, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value <= 0) return failure('construction', 'invalid-max-items', 'Virtual adapter ceilings must be positive safe integers.', { key, value })
  }
  return success(limits)
}

function compatibleLinearState<ID extends string>(expected: LinearLayoutState<ID>, current: LinearLayoutState<ID>): boolean {
  return current.generation >= expected.generation
    && expected.axis === current.axis
    && expected.flow === current.flow
    && expected.gap === current.gap
    && expected.crossOffset === current.crossOffset
    && expected.crossExtent === current.crossExtent
    && sameIDs(expected.domain.ids, current.domain.ids)
}

function sameIDs(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

function sequenceLocator<ID extends string>(sequence: { indexOf(id: ID): number | null }, id: ID): TabularVirtualLocator<ID> | null {
  const index = sequence.indexOf(id)
  return index === null ? null : Object.freeze({ id, index })
}

function tryExtentFor<ID extends string>(policy: TabularVirtualExtentPolicy<ID> | TabularVirtualEntryExtents, id: ID, index: number, axis: 'row' | 'column'): TabularVirtualResult<Extent> {
  if (policy.kind === 'uniform') return success(policy.extent)
  if (policy.kind === 'entries') return success(policy.row)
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

/** One rendered row of a window: the projection entry, its layout key and where it sits in the content. */
export interface TabularVirtualRowSlot {
  /** The position in the projection's rows. */
  readonly index: number
  readonly key: TabularRowID
  readonly offset: number
  readonly extent: number
}

/** The center columns to render, as a half-open range of the projection's center columns, and the room the others leave. */
export interface TabularVirtualColumnWindow {
  readonly start: number
  readonly end: number
  /** The inline size of the center columns before `start`. */
  readonly before: number
  /** The inline size of the center columns from `end` on. */
  readonly after: number
}

export interface TabularVirtualWindow {
  /** Ascending by index: the rows of the plan, the retained rows and the owners of merged cells that reach into the plan. */
  readonly rows: readonly TabularVirtualRowSlot[]
  /** The block size of the content past the last rendered row. */
  readonly tail: number
  /** Null for a table, which lays its columns out natively, or when no column plan is given. */
  readonly columns: TabularVirtualColumnWindow | null
}

export interface TabularVirtualWindowInput {
  readonly rows: VirtualLayoutPlan<TabularRowID>
  readonly columns?: VirtualLayoutPlan<TabularColumnID> | null | undefined
  /**
   * The layouts the plans were made from, with what was measured and resized since the adapter was created. Rows
   * outside the plan and the room around the center columns are placed by them.
   */
  readonly layouts: { readonly rows: RowLayoutState; readonly columns?: LinearLayoutState<TabularColumnID> | undefined }
  /**
   * Rows that stay rendered wherever the viewport is: the cursor row and the row being edited, so
   * focus and an open editor survive scrolling. A row that is not projected is ignored.
   */
  readonly retain?: readonly (TabularRowID | null | undefined)[]
}

/**
 * The entries to render for one frame, from the plans of the row layout and the column layout. A row
 * outside the plan is added when it is retained or when it owns a merged cell that a rendered row
 * is covered by, so a merged cell never loses its top at the window edge. Time: O(rendered rows x
 * merged cells of those rows); allocation: the slots. Rows that are not rendered cost nothing.
 */
export function planTabularVirtualWindow(
  adapter: DataTableVirtualAdapter | DataGridVirtualAdapter,
  projection: { readonly columns?: DataGridProjection['columns']; readonly spans: TabularSpanProjection },
  input: TabularVirtualWindowInput,
): TabularVirtualWindow {
  const grid = 'rowStrategy' in adapter ? adapter : null
  const { rows, columns: columnLayout } = input.layouts
  const placements = input.rows.placements
  const first = placements.length === 0 ? 0 : placements[0]!.index
  const last = placements.length === 0 ? -1 : placements[placements.length - 1]!.index
  const spans = projection.spans
  const window = grid === null || input.columns == null || columnLayout === undefined ? null : centerWindow(grid, input.columns)
  const extra = new Set<number>()
  const queue: number[] = []
  const include = (index: number): void => {
    if ((index < first || index > last) && !extra.has(index)) { extra.add(index); queue.push(index) }
  }
  const includeOwner = (index: number | null, covered: number): void => {
    if (index === null) return
    include(index)
    // A native table cannot lay a rowspan over omitted rows, so its owner brings the rows up to the covered one.
    if (grid === null) for (let at = index + 1; at < covered; at += 1) include(at)
  }
  for (const rowID of input.retain ?? []) {
    const located = rowID == null ? null : entryLocator(rows, rowID)
    if (located !== null) include(located.index)
  }
  if (spans.count > 0) {
    // Cells covered from above or from the left need their owners; the owner of an owner is closed in turn.
    const columns = grid === null || columnLayout === undefined ? null : columnLayout.domain
    let changed = true
    while (changed) {
      changed = false
      const visit = (index: number): void => {
        const key = rows.domain.at(index)
        const rowID = key === null ? null : rowIDOfKey(key)
        const cells = rowID === null ? undefined : spans.cells.get(rowID)
        if (cells === undefined) return
        for (const [columnID, span] of cells) {
          if (span.owner.rowID === rowID && span.owner.columnID === columnID) continue
          const local = columns === null || grid === null || window === null ? null : columns.indexOf(columnID)
          const inCenter = local !== null && grid !== null && local >= grid.partitions.start && local < grid.partitions.start + grid.partitions.center
          // A covered cell of a column that is not rendered needs no owner.
          if (window !== null && inCenter && (local! - grid!.partitions.start < window.start || local! - grid!.partitions.start >= window.end)) continue
          includeOwner(rows.domain.indexOf(getTabularRowKey(span.owner.rowID)), index)
          if (window !== null && columns !== null && grid !== null && span.owner.columnID !== columnID) {
            const ownerColumn = columns.indexOf(span.owner.columnID)
            const ownerLocal = ownerColumn === null ? null : ownerColumn - grid.partitions.start
            if (ownerLocal !== null && ownerLocal >= 0 && ownerLocal < window.start) { window.start = ownerLocal; changed = true }
          }
        }
      }
      for (let index = first; index <= last; index += 1) visit(index)
      for (let at = 0; at < queue.length; at += 1) visit(queue[at]!)
    }
  }
  const slots: TabularVirtualRowSlot[] = []
  const extras = [...extra].sort((left, right) => left - right)
  let cursor = 0
  const push = (index: number, offset: number, extent: number): void => {
    slots.push(Object.freeze({ index, key: rows.domain.at(index)!, offset, extent }))
  }
  while (cursor < extras.length && extras[cursor]! < first) {
    const index = extras[cursor++]!
    const rect = linearRectAt(rows, index)
    if (rect !== null) push(index, rect.y, rect.height)
  }
  for (const placement of placements) push(placement.index, placement.rect.y, placement.rect.height)
  while (cursor < extras.length) {
    const index = extras[cursor++]!
    const rect = linearRectAt(rows, index)
    if (rect !== null) push(index, rect.y, rect.height)
  }
  const lastSlot = slots[slots.length - 1]
  const tail = Math.max(0, input.rows.contentSize.height - (lastSlot === undefined ? 0 : lastSlot.offset + lastSlot.extent))
  return Object.freeze({
    rows: Object.freeze(slots),
    tail,
    columns: grid === null || window === null || columnLayout === undefined ? null : columnRoom(grid, columnLayout, window),
  })
}

/** The block size a merged cell takes, and what its own row takes of it. */
export interface TabularVirtualSpanExtent {
  readonly size: number
  readonly own: number
}

/**
 * The block size of a merged cell that starts at `rowID` and covers `rows` rows: the extents of the
 * entries from its own row to its last covered row, including the details between them. Rows have
 * measured or estimated heights, so a fixed multiple of one row's height does not fit. Null when the
 * row is not projected. Time: O(rows); allocation: none.
 */
export function measureTabularVirtualSpan(
  state: RowLayoutState,
  entries: readonly TabularProjectedRow[],
  span: { readonly rowID: TabularRowID; readonly rows: number },
): TabularVirtualSpanExtent | null {
  const at = state.domain.indexOf(getTabularRowKey(span.rowID))
  if (at === null) return null
  const first = linearRectAt(state, at)
  if (first === null) return null
  let last = first
  let remaining = span.rows - 1
  for (let index = at + 1; index < entries.length && remaining > 0; index += 1) {
    const kind = entries[index]!.kind
    if (kind === 'gap') break
    if (kind !== 'detail') remaining -= 1
    const rect = linearRectAt(state, index)
    if (rect === null) return null
    last = rect
  }
  return Object.freeze({ size: last.y + last.height - first.y, own: first.height })
}

/** The center columns a column plan reaches, as a half-open range of the projection's center columns. */
function centerWindow(adapter: DataGridVirtualAdapter, plan: VirtualLayoutPlan<TabularColumnID>): { start: number; end: number } {
  const { start, center } = adapter.partitions
  let from = Number.POSITIVE_INFINITY
  let to = -1
  for (const placement of plan.placements) {
    const local = placement.index - start
    if (local < 0 || local >= center) continue
    if (local < from) from = local
    if (local > to) to = local
  }
  return to < 0 ? { start: 0, end: 0 } : { start: from, end: to + 1 }
}

function columnRoom(
  adapter: DataGridVirtualAdapter,
  columns: LinearLayoutState<TabularColumnID>,
  window: { readonly start: number; readonly end: number },
): TabularVirtualColumnWindow {
  const { start, center } = adapter.partitions
  const offset = (index: number): number => index >= columns.domain.size ? columns.extents.totalExtent : columns.extents.offsetAt(index) ?? 0
  const base = offset(start)
  const centerEnd = offset(start + center)
  return Object.freeze({
    start: window.start,
    end: window.end,
    before: window.end === window.start ? centerEnd - base : offset(start + window.start) - base,
    after: window.end === window.start ? 0 : centerEnd - offset(start + window.end),
  })
}

/** What a window access asks for: the first row and how many rows. */
export interface TabularVirtualAccess {
  readonly start: number
  readonly size: number
}

export interface TabularVirtualAccessOptions {
  /** Window requests are aligned to this many rows, as the controller's `windowBlockSize` is. */
  readonly blockSize: number
  /** The absolute position of the projection's first row (`projection.rowOffset`). */
  readonly rowOffset?: number
  /** The known total; the request never reaches past it. */
  readonly total?: number | null
}

/**
 * The rows a row plan needs, as an aligned window access. The first loaded row is positioned by
 * walking back to the gap or run start before it (at most the rows of one retained run) and the
 * others by walking forward from it; a gap shows the rows its extent maps to at the gap's own row
 * extent, so a grouped window, whose projection carries a leading and a trailing gap, is planned
 * the same way as a flat one. Returns null when the plan renders nothing.
 */
export function planTabularVirtualAccess(
  adapter: DataTableVirtualAdapter | DataGridVirtualAdapter,
  entries: readonly TabularProjectedRow[],
  plan: VirtualLayoutPlan<TabularRowID>,
  options: TabularVirtualAccessOptions,
): TabularVirtualAccess | null {
  const placements = plan.placements
  if (placements.length === 0 || entries.length === 0) return null
  const blockSize = Math.max(1, Math.trunc(options.blockSize))
  const rowOffset = options.rowOffset ?? 0
  let low = Number.POSITIVE_INFINITY
  let high = -1
  const note = (position: number): void => {
    if (position < low) low = position
    if (position > high) high = position
  }
  const top = plan.renderBounds.y
  const bottom = plan.renderBounds.y + plan.renderBounds.height
  const gapRowExtent = gapRowExtentOf(adapter)
  // Placements ascend, so the first loaded row is positioned by walking back to its gap and each
  // later one by walking forward from the previous: O(entries between the first and last placement).
  let walked = -1
  let nextPosition = 0
  const positionOf = (index: number): number => {
    if (walked < 0 || index <= walked) {
      const position = entryPosition(entries, index, rowOffset)
      walked = index
      nextPosition = position + 1
      return position
    }
    let position = nextPosition
    for (let cursor = walked + 1; cursor <= index; cursor += 1) {
      const entry = entries[cursor]!
      if (entry.kind === 'gap') nextPosition = entry.start + (entry.count ?? 0)
      else if (entry.kind !== 'detail') { position = nextPosition; nextPosition += 1 }
    }
    walked = index
    return position
  }
  for (const placement of placements) {
    const entry = entries[placement.index]
    if (entry === undefined || entry.kind === 'detail') continue
    if (entry.kind === 'gap') {
      const count = entry.count ?? Math.max(1, Math.round(placement.rect.height / gapRowExtent))
      const unit = placement.rect.height / count
      const from = Math.max(0, Math.floor((Math.max(top, placement.rect.y) - placement.rect.y) / unit))
      const to = Math.min(count - 1, Math.max(from, Math.ceil((Math.min(bottom, placement.rect.y + placement.rect.height) - placement.rect.y) / unit) - 1))
      note(entry.start + from)
      note(entry.start + to)
    } else {
      note(positionOf(placement.index))
    }
  }
  if (high < 0) return null
  let start = Math.floor(low / blockSize) * blockSize
  let end = (Math.floor(high / blockSize) + 1) * blockSize
  const total = options.total ?? null
  if (total !== null) end = Math.min(end, Math.max(total, start + 1))
  start = Math.min(start, Math.max(0, end - 1))
  return Object.freeze({ start, size: Math.max(1, end - start) })
}

/** The extent one unloaded row stands for, from the adapter's extent policy; 1 when the policy does not say. */
function gapRowExtentOf(adapter: DataTableVirtualAdapter | DataGridVirtualAdapter): number {
  const policy = ('rowStrategy' in adapter ? gridPrivate.get(adapter)?.rowExtents : tablePrivate.get(adapter)?.rowExtents)
  if (policy === undefined) return 1
  const extent = policy.kind === 'entries' ? policy.gapRow ?? policy.row : policy.kind === 'uniform' ? policy.extent : null
  return extent === null ? 1 : Math.max(1, extentSize(extent))
}

function extentSize(extent: Extent): number {
  return extent.kind === 'unknown' ? extent.fallback : extent.value
}

/** The absolute position of a loaded row: the end of the closest gap before it, or the projection's offset, plus the rows between. */
function entryPosition(entries: readonly TabularProjectedRow[], index: number, rowOffset: number): number {
  let position = 0
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const entry = entries[cursor]!
    if (entry.kind === 'gap') return entry.start + (entry.count ?? 0) + position
    if (entry.kind !== 'detail') position += 1
  }
  return rowOffset + position
}

function success<T>(value: T): TabularVirtualResult<T> { return { ok: true, value } }
function failure<T>(errorClass: 'construction' | 'transition-rejection' | 'resource-rejection', code: TabularVirtualErrorCode, message: string, details?: Readonly<Record<string, unknown>>): TabularVirtualResult<T> {
  return { ok: false, error: Object.freeze({ class: errorClass, code, message, ...(details === undefined ? {} : { details }) }) }
}
function generationMismatch<T>(expected: number, actual: number): TabularVirtualResult<T> {
  return failure('transition-rejection', 'virtual-generation-mismatch', 'Current Virtual state does not descend from the adapter state.', { expectedMinimumGeneration: expected, actualGeneration: actual })
}
