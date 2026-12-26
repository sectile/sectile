import { getTabularCellValue, writeCellValue } from './cell-values.js'
import { fail, nextRevision, ok, visibleRowIndexOf } from '../foundation.js'
import type {
  TabularCellAddress,
  TabularCellCommit,
  TabularColumnID,
  TabularCommitEntry,
  TabularCommitRecord,
  TabularCommitStatus,
  TabularCommits,
  TabularLimits,
  TabularProjectedRow,
  TabularResult,
  TabularRow,
  TabularRowID,
  TabularSnapshot,
  TabularState,
  TabularValueChange,
  TabularWireValue,
} from '../tabular.contracts.js'

export const EMPTY_COMMITS: TabularCommits = Object.freeze({ cellCount: 0, pendingOptimistic: 0, records: new Map(), rows: new Map() })

/** The state with its commits replaced; `commitCellCount` always follows them, here and nowhere else. */
export function withCommits(state: TabularState, commits: TabularCommits): TabularState {
  return commits === state.commits ? state : Object.freeze({ ...state, commits, commitCellCount: commits.cellCount })
}

/** The request that saved each cell of a row while this very row was shown. A later answer brings rows of its own. */
const savedOver = new WeakMap<TabularRow, Map<TabularColumnID, number>>()

/**
 * What a cell holds now. A pending commit holds its value, and so does a saved one until the source answers with a row
 * that it read since. A failed one wrote nothing. Cost: O(1).
 */
export function getHeldCellValue(state: TabularState, cell: TabularCellAddress, row: TabularRow): TabularWireValue {
  const latest = getTabularCellCommit({ state }, cell)
  const holds = latest !== null
    && (latest.status === 'pending' || (latest.status === 'saved' && savedOver.get(row)?.get(cell.columnID) === latest.requestID))
  return holds ? latest.value : getTabularCellValue(row.cells, cell.columnID)
}

function markSaved(state: TabularState, record: TabularCommitRecord): void {
  if (state.acceptedViewState.kind === 'none') return
  const { view } = state.acceptedViewState
  const { indexes } = visibleRowIndexOf(view)
  for (const { cell } of record.changes) {
    const row = view.rows[indexes.get(cell.rowID) ?? -1]
    if (row === undefined) continue
    const saved = savedOver.get(row) ?? new Map<TabularColumnID, number>()
    savedOver.set(row, saved.set(cell.columnID, record.requestID))
  }
}

function statusOf(record: TabularCommitRecord, cell: TabularCellAddress): TabularCommitStatus {
  if (record.status !== 'failed') return record.status
  return record.failedCells === null || record.failedCells.get(cell.rowID)?.has(cell.columnID) === true ? 'failed' : 'saved'
}

/**
 * The newest commit that touched a cell, or null. Cost: one comparison while no commit is retained,
 * otherwise two map reads and one record read, whatever the number of retained commits.
 */
export function getTabularCellCommit(snapshot: Pick<TabularSnapshot, 'state'>, cell: TabularCellAddress): TabularCellCommit | null {
  const { commits, commitCellCount } = snapshot.state
  if (commitCellCount === 0) return null
  const entry = commits.rows.get(cell.rowID)?.get(cell.columnID)
  const record = entry === undefined ? undefined : commits.records.get(entry.requestID)
  if (entry === undefined || record === undefined) return null
  const status = statusOf(record, cell)
  const { change } = entry
  return Object.freeze({
    status,
    requestID: record.requestID,
    value: change.value,
    baseValue: change.baseValue,
    mode: change.mode,
    ...(status === 'failed' ? { error: record.error } : {}),
  })
}

/** What a retained commit contributes to a cell's display state: `saving`, `save-failed`, `saved` or nothing. */
export function getTabularCommitDisplayState(state: TabularState, cell: TabularCellAddress): 'saving' | 'save-failed' | 'saved' | null {
  if (state.commitCellCount === 0) return null
  const entry = state.commits.rows.get(cell.rowID)?.get(cell.columnID)
  const record = entry === undefined ? undefined : state.commits.records.get(entry.requestID)
  if (record === undefined) return null
  const status = statusOf(record, cell)
  return status === 'pending' ? 'saving' : status === 'failed' ? 'save-failed' : 'saved'
}

/** A working copy of the commits: records and the row index are copied once, and a row's own map the first time it changes. */
class CommitDraft {
  public readonly records: Map<number, TabularCommitRecord>
  public readonly rows: Map<TabularRowID, Map<TabularColumnID, TabularCommitEntry>>
  public cellCount: number
  public pendingOptimistic: number
  readonly #copied = new Set<TabularRowID>()

  public constructor(commits: TabularCommits) {
    this.records = new Map(commits.records)
    this.rows = new Map(commits.rows as Map<TabularRowID, Map<TabularColumnID, TabularCommitEntry>>)
    this.cellCount = commits.cellCount
    this.pendingOptimistic = commits.pendingOptimistic
  }

  /** The row's entries as a map this draft owns. */
  public row(rowID: TabularRowID): Map<TabularColumnID, TabularCommitEntry> {
    let entries = this.rows.get(rowID)
    if (!this.#copied.has(rowID)) {
      entries = new Map(entries)
      this.rows.set(rowID, entries)
      this.#copied.add(rowID)
    }
    return entries!
  }

  public remove(rowID: TabularRowID, columnID: TabularColumnID): void {
    const entries = this.row(rowID)
    entries.delete(columnID)
    if (entries.size === 0) { this.rows.delete(rowID); this.#copied.delete(rowID) }
  }

  /** One cell no longer points at the record; a failed or saved record nothing points at is dropped. */
  public release(requestID: number): void {
    const record = this.records.get(requestID)
    if (record === undefined) return
    const liveCells = record.liveCells - 1
    if (liveCells === 0 && record.status !== 'pending') this.delete(record)
    else this.records.set(requestID, Object.freeze({ ...record, liveCells }))
  }

  public delete(record: TabularCommitRecord): void {
    this.records.delete(record.requestID)
    this.cellCount -= record.changes.length
  }

  /** Removes a saved record and the index entries that still point at it. */
  public evict(record: TabularCommitRecord): void {
    for (const { cell } of record.changes) {
      if (this.rows.get(cell.rowID)?.get(cell.columnID)?.requestID === record.requestID) this.remove(cell.rowID, cell.columnID)
    }
    this.delete(record)
  }

  public finish(): TabularCommits {
    return this.cellCount === 0 && this.records.size === 0
      ? EMPTY_COMMITS
      : Object.freeze({ cellCount: this.cellCount, pendingOptimistic: this.pendingOptimistic, records: this.records, rows: this.rows })
  }
}

/**
 * Retains one request for `changes`. A change replaces the newest entry of its cell, whatever that entry's
 * status; the older record keeps its other cells and goes when none is left. Saved records are evicted oldest
 * first to make room, and pending and failed cells alone beyond `maxCommitCells` fail the request.
 * Cost: O(retained records + rows with entries + c) for c changes, plus the evicted records' cells.
 */
export function requestTabularCommit(
  state: TabularState,
  changes: readonly TabularValueChange[],
  limits: Pick<TabularLimits, 'maxCommitCells'>,
): TabularResult<{ readonly state: TabularState; readonly requestID: number }> {
  const requestID = nextRevision(state.commitRevision)
  if (!requestID.ok) return requestID
  const draft = new CommitDraft(state.commits)
  for (const { cell } of changes) {
    const previous = draft.rows.get(cell.rowID)?.get(cell.columnID)
    if (previous !== undefined) draft.release(previous.requestID)
  }
  if (draft.cellCount + changes.length > limits.maxCommitCells) {
    for (const record of [...draft.records.values()]) {
      if (record.status !== 'saved') continue
      draft.evict(record)
      if (draft.cellCount + changes.length <= limits.maxCommitCells) break
    }
  }
  if (draft.cellCount + changes.length > limits.maxCommitCells) {
    return fail('resource-rejection', 'commit-ceiling-exceeded', 'Pending and failed commits exceed the configured ceiling.', {
      actual: draft.cellCount + changes.length,
      ceiling: limits.maxCommitCells,
    })
  }
  const optimisticCells = changes.reduce((count, change) => count + (change.mode === 'optimistic' ? 1 : 0), 0)
  draft.records.set(requestID.value, Object.freeze({
    requestID: requestID.value,
    status: 'pending' as const,
    changes,
    failedCells: null,
    error: undefined,
    liveCells: changes.length,
    optimisticCells,
  }))
  for (const change of changes) draft.row(change.cell.rowID).set(change.cell.columnID, Object.freeze({ requestID: requestID.value, change }))
  draft.cellCount += changes.length
  draft.pendingOptimistic += optimisticCells
  return ok(Object.freeze({
    state: Object.freeze({ ...withCommits(state, draft.finish()), commitRevision: requestID.value }),
    requestID: requestID.value,
  }))
}

function pendingRecord(state: TabularState, requestID: number): TabularResult<TabularCommitRecord> {
  const record = state.commits.records.get(requestID)
  return record !== undefined && record.status === 'pending'
    ? ok(record)
    : fail('transition-rejection', 'stale-request', 'Request ID does not identify a pending commit.', { requestID })
}

/** The host wrote every change. Cost: O(retained records + 1). */
export function resolveTabularCommit(state: TabularState, requestID: number): TabularResult<TabularState> {
  const found = pendingRecord(state, requestID)
  if (!found.ok) return found
  const record = found.value
  markSaved(state, record)
  const draft = new CommitDraft(state.commits)
  draft.pendingOptimistic -= record.optimisticCells
  if (record.liveCells === 0) draft.delete(record)
  else draft.records.set(requestID, Object.freeze({ ...record, status: 'saved' as const }))
  return ok(withCommits(state, draft.finish()))
}

/**
 * The host could not write the changes, or the cells it names. Cells outside `cells` were written and count as
 * saved. Cost: O(retained records + c) for a record of c changes.
 */
export function failTabularCommit(
  state: TabularState,
  details: { readonly requestID: number; readonly error: unknown; readonly cells?: readonly TabularCellAddress[] },
): TabularResult<{ readonly state: TabularState; readonly cell: TabularCellAddress; readonly count: number }> {
  const found = pendingRecord(state, details.requestID)
  if (!found.ok) return found
  const record = found.value
  let failedCells: Map<TabularRowID, Set<TabularColumnID>> | null = null
  let count = record.changes.length
  let first = record.changes[0]!.cell
  if (details.cells !== undefined) {
    if (!Array.isArray(details.cells) || details.cells.some((cell) => cell === null || typeof cell !== 'object')) {
      return fail('transition-rejection', 'invalid-data-table-event', 'Failed cells must be a list of cells.', { requestID: details.requestID })
    }
    const named = new Map<TabularRowID, Set<TabularColumnID>>()
    for (const cell of details.cells) {
      let columns = named.get(cell.rowID)
      if (columns === undefined) named.set(cell.rowID, columns = new Set())
      columns.add(cell.columnID)
    }
    const failed = record.changes.filter(({ cell }) => named.get(cell.rowID)?.has(cell.columnID) === true)
    if (failed.length === 0 || failed.length !== countCells(named)) {
      return fail('transition-rejection', 'invalid-data-table-event', 'Failed cells must be cells of the commit.', { requestID: details.requestID })
    }
    if (failed.length < record.changes.length) {
      failedCells = named
      count = failed.length
      first = failed[0]!.cell
    }
  }
  // The cells that did not fail were written; the status of the others keeps their mark from being read.
  if (failedCells !== null) markSaved(state, record)
  const draft = new CommitDraft(state.commits)
  draft.pendingOptimistic -= record.optimisticCells
  if (record.liveCells === 0) draft.delete(record)
  else draft.records.set(record.requestID, Object.freeze({ ...record, status: 'failed' as const, failedCells, error: details.error }))
  return ok(Object.freeze({ state: withCommits(state, draft.finish()), cell: first, count }))
}

function countCells(cells: ReadonlyMap<TabularRowID, ReadonlySet<TabularColumnID>>): number {
  let count = 0
  for (const columns of cells.values()) count += columns.size
  return count
}

/** Forgets a cell's saved or failed marker, as beginning to edit it does; a pending cell and a cell without one are left. */
export function clearTabularCommit(state: TabularState, cell: TabularCellAddress): TabularState {
  const entry = state.commitCellCount === 0 ? undefined : state.commits.rows.get(cell.rowID)?.get(cell.columnID)
  const record = entry === undefined ? undefined : state.commits.records.get(entry.requestID)
  if (entry === undefined || record === undefined || statusOf(record, cell) === 'pending') return state
  const draft = new CommitDraft(state.commits)
  draft.remove(cell.rowID, cell.columnID)
  draft.release(entry.requestID)
  return withCommits(state, draft.finish())
}

/** Drops the commits of rows the source removed. Cost: O(entries of the removed rows); nothing while none is retained. */
export function pruneTabularCommits(state: TabularState, removedRowIDs: readonly TabularRowID[]): TabularState {
  if (state.commitCellCount === 0 || removedRowIDs.length === 0) return state
  let draft: CommitDraft | null = null
  for (const rowID of removedRowIDs) {
    const entries = (draft?.rows ?? state.commits.rows).get(rowID)
    if (entries === undefined) continue
    draft ??= new CommitDraft(state.commits)
    for (const { requestID } of entries.values()) draft.release(requestID)
    draft.rows.delete(rowID)
  }
  return draft === null ? state : withCommits(state, draft.finish())
}

/** The pending requests a source replacement or reset drops, oldest first. */
export function pendingCommitRequestIDs(commits: TabularCommits): readonly number[] {
  const pending: number[] = []
  for (const record of commits.records.values()) if (record.status === 'pending') pending.push(record.requestID)
  return pending
}

const overlays = new WeakMap<readonly TabularProjectedRow[], { readonly commits: TabularCommits; readonly rows: readonly TabularProjectedRow[] }>()

/**
 * The rows with the values of pending optimistic changes laid over them, so a failure or a rollback restores
 * the exact accepted value by simply no longer overlaying. Nothing is read while no optimistic change is
 * pending; otherwise one pass over the rows with one row lookup each, cached per rows array and commits.
 */
export function overlayCommittedRows<Row extends TabularProjectedRow>(rows: readonly Row[], commits: TabularCommits): readonly Row[] {
  if (commits.pendingOptimistic === 0) return rows
  const cached = overlays.get(rows)
  if (cached !== undefined && cached.commits === commits) return cached.rows as readonly Row[]
  let overlaid: TabularProjectedRow[] | null = null
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!
    if (row.kind !== 'leaf') continue
    const entries = commits.rows.get(row.id)
    if (entries === undefined) continue
    let cells: Record<TabularColumnID, TabularWireValue> | null = null
    for (const [columnID, entry] of entries) {
      if (entry.change.mode !== 'optimistic' || commits.records.get(entry.requestID)?.status !== 'pending') continue
      cells ??= { ...row.cells }
      writeCellValue(cells, columnID, entry.change.value)
    }
    if (cells === null) continue
    overlaid ??= rows.slice()
    overlaid[index] = Object.freeze({ ...row, cells: Object.freeze(cells) }) as unknown as TabularProjectedRow
  }
  const result = (overlaid === null ? rows : Object.freeze(overlaid)) as readonly Row[]
  overlays.set(rows, { commits, rows: result })
  return result
}
