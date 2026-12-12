import { fail, ok, validateID } from '../foundation.js'
import { getTabularCommitDisplayState } from './commits.js'
import type {
  TabularCellAddress,
  TabularCellDisplayState,
  TabularCellStatusEntry,
  TabularCellStatuses,
  TabularCommand,
  TabularGroupID,
  TabularGroupStatus,
  TabularLimits,
  TabularRequest,
  TabularResult,
  TabularRowID,
  TabularSnapshot,
  TabularState,
  TabularView,
} from '../tabular.contracts.js'

export const EMPTY_CELL_STATUSES: TabularCellStatuses = Object.freeze({ count: 0, rows: new Map() })

/** What a host may say about one cell: loading, or failed with its own account of the failure. */
export interface TabularCellStatusDetails {
  readonly cell: TabularCellAddress
  readonly status: TabularCellStatusEntry['status']
  readonly error?: unknown
  /** The source generation the host started its load under; a different current generation refuses the event. */
  readonly sourceGeneration?: number
}

/** The host's status entry for one cell, or null. Cost: two map lookups, none while the map is empty. */
export function getTabularCellStatus(snapshot: Pick<TabularSnapshot, 'state'>, cell: TabularCellAddress): TabularCellStatusEntry | null {
  const statuses = snapshot.state.cellStatuses
  return statuses.count === 0 ? null : statuses.rows.get(cell.rowID)?.get(cell.columnID) ?? null
}

/**
 * What one cell shows beyond its value, or null, most urgent first: `saving` and `save-failed` from the
 * cell's commit, then the host's `loading` and `error`, then `saved`. A commit in flight or failed therefore
 * speaks over a load the host reports, and a saved marker never hides one. Cost: two map reads in each of
 * the two indexes, none while both are empty.
 */
export function getTabularCellDisplayState(snapshot: Pick<TabularSnapshot, 'state'>, cell: TabularCellAddress): TabularCellDisplayState | null {
  const committed = getTabularCommitDisplayState(snapshot.state, cell)
  if (committed === 'saving' || committed === 'save-failed') return committed
  return getTabularCellStatus(snapshot, cell)?.status ?? committed
}

/**
 * Records a cell's status. A cell that already has one keeps counting once; a new cell beyond
 * `maxCellStatuses` fails. Cost: O(rows with a status) to copy the row index plus O(statuses of the
 * cell's row) to copy its entry map, bounded by the ceiling; the entries of other rows are shared.
 */
export function setTabularCellStatus(
  state: TabularState,
  details: TabularCellStatusDetails,
  limits: Pick<TabularLimits, 'maxCellStatuses' | 'maxIDCodeUnits'>,
): TabularResult<TabularState> {
  const { cell, status } = details
  const checked = checkCell(state, cell, details.sourceGeneration, limits)
  if (!checked.ok) return checked
  if (status !== 'loading' && status !== 'error') {
    return fail('transition-rejection', 'invalid-data-table-event', 'Cell status must be loading or error.', { status })
  }
  const error = status === 'error' ? details.error : undefined
  const statuses = state.cellStatuses
  const row = statuses.rows.get(cell.rowID)
  const previous = row?.get(cell.columnID)
  if (previous !== undefined && previous.status === status && previous.error === error) return ok(state)
  if (previous === undefined && statuses.count >= limits.maxCellStatuses) {
    return fail('resource-rejection', 'cell-status-ceiling-exceeded', 'Cell statuses exceed the configured ceiling.', {
      actual: statuses.count + 1,
      ceiling: limits.maxCellStatuses,
    })
  }
  const entries = new Map(row)
  entries.set(cell.columnID, Object.freeze(error === undefined ? { status } : { status, error }))
  const rows = new Map(statuses.rows)
  rows.set(cell.rowID, entries)
  return ok(Object.freeze({
    ...state,
    cellStatuses: Object.freeze({ count: previous === undefined ? statuses.count + 1 : statuses.count, rows }),
  }))
}

/** Removes a cell's status; a cell without one leaves the state unchanged. Same cost as setting. */
export function clearTabularCellStatus(
  state: TabularState,
  details: Pick<TabularCellStatusDetails, 'cell' | 'sourceGeneration'>,
  limits: Pick<TabularLimits, 'maxIDCodeUnits'>,
): TabularResult<TabularState> {
  const { cell } = details
  const checked = checkCell(state, cell, details.sourceGeneration, limits)
  if (!checked.ok) return checked
  const statuses = state.cellStatuses
  const row = statuses.rows.get(cell.rowID)
  if (row?.has(cell.columnID) !== true) return ok(state)
  const rows = new Map(statuses.rows)
  if (row.size === 1) rows.delete(cell.rowID)
  else {
    const entries = new Map(row)
    entries.delete(cell.columnID)
    rows.set(cell.rowID, entries)
  }
  return ok(Object.freeze({ ...state, cellStatuses: Object.freeze({ count: statuses.count - 1, rows }) }))
}

/** The command asking the host to load a cell again; the status stays until the host sets or clears it. */
export function requestTabularCellReload(
  state: TabularState,
  cell: TabularCellAddress,
  limits: Pick<TabularLimits, 'maxIDCodeUnits'>,
): TabularResult<TabularCommand> {
  const checked = checkCell(state, cell, undefined, limits)
  if (!checked.ok) return checked
  return ok(Object.freeze({
    type: 'request-cell-reload' as const,
    cell: Object.freeze({ rowID: cell.rowID, columnID: cell.columnID }),
    sourceGeneration: state.sourceGeneration,
  }))
}

/** Drops the statuses of rows the source removed. Cost: O(removed rows); nothing when the map is empty. */
export function pruneTabularCellStatuses(statuses: TabularCellStatuses, removedRowIDs: readonly TabularRowID[]): TabularCellStatuses {
  if (statuses.count === 0 || removedRowIDs.length === 0) return statuses
  let rows: Map<TabularRowID, ReadonlyMap<string, TabularCellStatusEntry>> | null = null
  let count = statuses.count
  for (const rowID of removedRowIDs) {
    const removed = (rows ?? statuses.rows).get(rowID)
    if (removed === undefined) continue
    rows ??= new Map(statuses.rows)
    rows.delete(rowID)
    count -= removed.size
  }
  return rows === null ? statuses : count === 0 ? EMPTY_CELL_STATUSES : Object.freeze({ count, rows })
}

function checkCell(
  state: TabularState,
  cell: TabularCellAddress,
  sourceGeneration: number | undefined,
  limits: Pick<TabularLimits, 'maxIDCodeUnits'>,
): TabularResult<true> {
  const rowError = validateID(cell?.rowID, 'rowID', limits)
  if (rowError !== null) return { ok: false, error: rowError }
  const columnError = validateID(cell.columnID, 'columnID', limits)
  if (columnError !== null) return { ok: false, error: columnError }
  if (sourceGeneration !== undefined && sourceGeneration !== state.sourceGeneration) {
    return fail('transition-rejection', 'stale-source-generation', 'The cell status belongs to a replaced source.', {
      sourceGeneration,
      currentSourceGeneration: state.sourceGeneration,
    })
  }
  return ok(true)
}

/**
 * The groups a request expands that the view still shows collapsed: the ones whose children are on
 * their way. Cost: O(rows + request expansion), once per request.
 */
export function groupsAwaitingChildren(request: Pick<TabularRequest, 'expansion'>, view: TabularView | null): readonly TabularGroupID[] {
  if (view === null || request.expansion.length === 0) return EMPTY_GROUPS
  const requested = new Set(request.expansion)
  const collapsed = new Set<TabularGroupID>()
  for (const row of view.rows) if (row.kind === 'group' && !row.expanded && requested.has(row.id)) collapsed.add(row.id)
  return collapsed.size === 0 ? EMPTY_GROUPS : Object.freeze(request.expansion.filter((id) => collapsed.has(id)))
}

const EMPTY_GROUPS: readonly TabularGroupID[] = Object.freeze([])
const groupStatusesByRequestState = new WeakMap<object, { readonly view: TabularView | null; readonly statuses: ReadonlyMap<TabularGroupID, TabularGroupStatus> | null }>()

/**
 * Group rows that are loading or failed, or null when none is. A group is loading while a pending
 * request expands it and the accepted view still shows it collapsed; it is in error after that
 * request failed. Retrying is `request-view`. Built once per request state, so a projection reads
 * it per row in one lookup.
 */
export function getTabularGroupStatuses(snapshot: Pick<TabularSnapshot, 'state'>): ReadonlyMap<TabularGroupID, TabularGroupStatus> | null {
  const { requestState, acceptedViewState } = snapshot.state
  if (requestState.kind !== 'pending' && requestState.kind !== 'failed') return null
  const view = acceptedViewState.kind === 'none' ? null : acceptedViewState.view
  const cached = groupStatusesByRequestState.get(requestState)
  if (cached !== undefined && cached.view === view) return cached.statuses
  let statuses: Map<TabularGroupID, TabularGroupStatus> | null = null
  const groups = requestState.kind === 'failed'
    ? requestState.failedGroups
    : groupsAwaitingChildren(requestState.pendingRequest, view)
  if (groups.length > 0) {
    statuses = new Map()
    for (const id of groups) statuses.set(id, requestState.kind === 'failed' ? 'error' : 'loading')
  }
  groupStatusesByRequestState.set(requestState, { view, statuses })
  return statuses
}
