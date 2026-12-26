import { canonicalizeTabularAccessState, cursorForPage, forgetTabularCount, forgetWindowCount, keepLandingPage, sameTabularAccess, settleWindowRequest, takeTabularAccess } from '../model/access.js'
import { canonicalizeTabularColumnState, projectTabularColumnPartitions, type TabularColumnPartitions } from '../model/columns.js'
import { canonicalizeTabularExpansion, sameExpansion } from '../model/expansion.js'
import { overlayCommittedRows } from '../model/commits.js'
import { asTransitionRejection } from '@sectile/core/result'
import { fail, nextRevision, ok, sameIDs } from '../foundation.js'
import { canonicalizeRowSelection, checkSelectionMode, reconcileRowSelectionBinding, rowSelectionScopeError, sameRowSelection } from '../model/selection.js'
import { canonicalizeTabularStateQuery, getTabularLoadStatus, projectTabularSpans } from '../model/model.js'
export { getTabularCellSpan, isTabularCellCovered } from '../model/model.js'
import { sameTabularMatch, sameTabularQuery } from '../source/query.js'
import { getTabularRowOffset, planTabularWindowRequest, projectTabularDetails } from '../model/window.js'
import type {
  TabularAcceptedViewState,
  TabularAccessRange,
  TabularAccessState,
  TabularCommand,
  TabularQuery,
  TabularColumnDefinition,
  TabularControlledValues,
  TabularCount,
  TabularGroupID,
  TabularModel,
  TabularProjectedRow,
  TabularRequest,
  TabularResult,
  TabularRowID,
  TabularRowSelection,
  TabularSelectionRules,
  TabularSnapshot,
  TabularSort,
  TabularSpanProjection,
  TabularState,
} from '../tabular.contracts.js'

const models = new WeakMap<object, TabularModel>()
const EMPTY_PROJECTED_ROWS = Object.freeze([]) as readonly TabularProjectedRow[]

export function retainDataTableModel(controller: object, model: TabularModel): void {
  models.set(controller, model)
}

// A profile built on a table names the rows its window blocks keep loaded, as the grid's cursor and edit rows.
export const windowKeeps: WeakMap<object, () => readonly (TabularRowID | null)[]> = new WeakMap()

// A profile built on a table stores its own state beside each new state of the table, before anyone is told of either.
export const stateFollowers: WeakMap<object, (snapshot: TabularSnapshot) => void> = new WeakMap()

export function dataTableModelOf(controller: object): TabularModel {
  const model = models.get(controller)
  if (model === undefined) throw new Error('DataTable controller model is unavailable.')
  return model
}

/**
 * Sort cycle: first direction, opposite, then cleared (or back to first when the column is not
 * removable). Replace leaves only this column; append advances it in place or adds it last,
 * evicting the lowest-priority rules beyond the limit. An explicit `direction` states the outcome instead of
 * advancing the cycle: a direction sorts the column that way, and null removes only its rule, which a column
 * that is not removable keeps.
 */
export function toggleColumnSort(
  sort: readonly TabularSort[],
  column: TabularColumnDefinition,
  details: { readonly mode: 'replace' | 'append'; readonly limit: number; readonly direction?: TabularSort['direction'] | null | undefined },
): TabularResult<readonly TabularSort[]> {
  if (details.mode !== 'replace' && details.mode !== 'append') {
    return fail('transition-rejection', 'invalid-query-event', 'Sort toggle mode must be replace or append.')
  }
  const explicit = details.direction
  if (explicit !== undefined && explicit !== null && explicit !== 'ascending' && explicit !== 'descending') {
    return fail('transition-rejection', 'invalid-query-event', 'Sort toggle direction must be ascending, descending or null.')
  }
  const first = column.sortFirstDirection ?? 'ascending'
  const index = sort.findIndex((rule) => rule.columnID === column.id)
  const previous = sort[index]
  // Clearing a column without a rule changes nothing, and a column that cannot be removed keeps its rule.
  if (explicit === null && (previous === undefined || column.sortRemovable === false)) return ok(sort)
  const direction = explicit !== undefined
    ? explicit
    : previous === undefined
      ? first
      : previous.direction === first
        ? first === 'ascending' ? 'descending' : 'ascending'
        : column.sortRemovable === false ? first : null
  const rule: TabularSort | null = direction === null ? null : Object.freeze({
    id: column.id,
    columnID: column.id,
    direction,
    comparator: column.sortComparator ?? 'text',
    nulls: previous?.nulls ?? 'last',
  })
  // An explicit null names the outcome for this column alone, so it never discards the other columns' rules.
  if (explicit === null) return ok(Object.freeze(sort.filter((_, position) => position !== index)))
  if (details.mode === 'replace') return ok(Object.freeze(rule === null ? [] : [rule]))
  const next = previous === undefined ? sort.slice(0, details.limit - 1) : [...sort]
  if (previous === undefined) next.push(rule!)
  else if (rule === null) next.splice(index, 1)
  else next[index] = rule
  return ok(Object.freeze(next))
}

/**
 * Records what a settled request announces and returns the `announce-load` command it owes. A view
 * whose status and count match the previous settlement owes nothing; a failure is always announced,
 * because a retry that fails again is news.
 */
export function announceSettledLoad(
  state: TabularState,
  repeat: boolean,
): { readonly state: TabularState; readonly commands: readonly TabularCommand[] } {
  const view = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
  let loadedRowCount = 0
  if (view !== null) for (const row of view.rows) if (row.kind === 'leaf') loadedRowCount++
  const status = getTabularLoadStatus({ state })
  const matchingLeafCount: TabularCount = view?.matchingLeafCount ?? Object.freeze({ kind: 'unknown' as const })
  const key = Object.freeze({
    status,
    matchingLeafCount: matchingLeafCount.kind === 'known' ? matchingLeafCount.value : null,
    loadedRowCount,
  })
  const previous = state.announcedLoad
  const unchanged = !repeat && previous !== null && previous.status === key.status
    && previous.matchingLeafCount === key.matchingLeafCount
    && (key.matchingLeafCount !== null || previous.loadedRowCount === key.loadedRowCount)
  return Object.freeze({
    state: Object.freeze({ ...state, announcedLoad: key }),
    commands: unchanged ? Object.freeze([]) : Object.freeze([
      Object.freeze({ type: 'announce-load' as const, status, matchingLeafCount, loadedRowCount }),
    ]),
  })
}

export function resetAccessForQuery(state: TabularAccessState): TabularAccessState {
  return state.kind === 'page'
    ? Object.freeze({ ...state, page: 1, visibleRowCount: null, pagination: null })
    : Object.freeze({
        kind: 'window' as const,
        window: Object.freeze({ ...state.window, start: 0, total: null, pending: null }),
      })
}

/** What the values of an owner make of a table. `asks` tells whether they need another view, or only answer what a query waited for. */
export interface ControlledDataTableState {
  readonly state: TabularState
  readonly asks: 'changed' | 'awaited' | null
}

/** Applies the externally owned values. A value that fails its construction-time check is a rejected transition here. */
export function prepareControlledDataTableState(
  model: TabularModel,
  current: TabularState,
  values: TabularControlledValues,
): TabularResult<ControlledDataTableState> {
  return asTransitionRejection(prepareControlledValues(model, current, values))
}

function prepareControlledValues(
  model: TabularModel,
  current: TabularState,
  values: TabularControlledValues,
): TabularResult<ControlledDataTableState> {
  for (const key of ['query', 'rowSelection', 'columnState', 'accessState', 'expansion', 'detailExpansion'] as const) {
    if ((values[key] !== undefined) !== model.controlled[key]) {
      return fail('transition-rejection', 'invalid-controlled-shape', 'Controlled values must preserve construction-time ownership.', { key })
    }
  }
  let next = current
  let requestNeeded = false
  if (values.query !== undefined && values.query !== current.query) {
    const query = canonicalizeTabularStateQuery(model, values.query, current)
    if (!query.ok) return query
    if (!sameTabularQuery(current.query, query.value)) {
      const revisions = nextQueryRevisions(next, query.value)
      if (!revisions.ok) return revisions
      next = Object.freeze({
        ...next,
        query: query.value,
        ...revisions.value,
        rowSelection: reconcileRowSelectionBinding(next.rowSelection, next.sourceGeneration, revisions.value.matchRevision, false),
        accessState: model.controlled.accessState ? forgetTabularCount(next.accessState) : resetAccessForQuery(next.accessState),
      })
      requestNeeded = true
    }
  }
  if (values.rowSelection !== undefined) {
    const selection = canonicalizeRowSelection(values.rowSelection, model.limits)
    if (!selection.ok) return selection
    const held = checkSelectionMode(model.selection, selection.value)
    if (!held.ok) return held
    if (rowSelectionScopeError(selection.value, next.sourceGeneration, next.matchRevision) === null
      && !sameRowSelection(next.rowSelection, selection.value)) {
      next = Object.freeze({ ...next, rowSelection: selection.value })
    }
  }
  if (values.columnState !== undefined) {
    const schema = current.acceptedViewState.kind === 'none' ? model : current.acceptedViewState.view.columnSchema
    const columnState = canonicalizeTabularColumnState(values.columnState, schema.columns, schema.headers)
    if (!columnState.ok) return columnState
    const changed = !sameIDs(current.columnState.order, columnState.value.order)
      || !sameIDs(current.columnState.hidden, columnState.value.hidden)
      || !sameIDs(current.columnState.pinnedStart, columnState.value.pinnedStart)
      || !sameIDs(current.columnState.pinnedEnd, columnState.value.pinnedEnd)
    const projectionGeneration = changed
      ? nextRevision(next.projectionGeneration)
      : ok(next.projectionGeneration)
    if (!projectionGeneration.ok) return projectionGeneration
    next = Object.freeze({
      ...next,
      columnState: columnState.value,
      projectionGeneration: projectionGeneration.value,
    })
  }
  if (values.accessState !== undefined && values.accessState !== current.accessState) {
    const accessState = canonicalizeTabularAccessState(values.accessState, model.limits)
    if (!accessState.ok) return accessState
    const asked = takeTabularAccess(next.accessState, accessState.value)
    if (!sameTabularAccess(asked, next.accessState)) {
      next = Object.freeze({ ...next, accessState: asked })
      requestNeeded = true
    }
  }
  if (values.expansion !== undefined && values.expansion !== current.expansion) {
    const expansion = canonicalizeTabularExpansion(values.expansion, model.limits)
    if (!expansion.ok) return expansion
    if (!sameExpansion(expansion.value, next.expansion)) {
      const expansionRevision = nextRevision(next.expansionRevision)
      if (!expansionRevision.ok) return expansionRevision
      next = Object.freeze({ ...next, expansion: expansion.value, expansionRevision: expansionRevision.value, accessState: forgetWindowCount(next.accessState) })
      requestNeeded = true
    }
  }
  if (values.detailExpansion !== undefined && values.detailExpansion !== current.detailExpansion) {
    const detailExpansion = canonicalizeTabularExpansion(values.detailExpansion, model.limits)
    if (!detailExpansion.ok) return detailExpansion
    // A detail is content under its row, so opening or closing one never asks the source for anything.
    const replaced = replaceDetailExpansion(next, detailExpansion.value)
    if (!replaced.ok) return replaced
    next = replaced.value.state
  }
  // A query of the table's own waits for the owner of its page. An owner that keeps the page has answered as well.
  return ok({ state: next, asks: requestNeeded ? 'changed' : awaitsPageOwner(next) ? 'awaited' : null })
}

/** Whether a new query still waits for the owner of the page to say which page of it to show. */
export function awaitsPageOwner(state: Pick<TabularState, 'queryRevision' | 'requestedQueryRevision'>): boolean {
  return state.requestedQueryRevision !== state.queryRevision
}

/** The revisions a query change advances: always the query's, and the match's only when membership changed. */
export function nextQueryRevisions(
  state: Pick<TabularState, 'query' | 'queryRevision' | 'matchRevision'>,
  query: TabularQuery,
): TabularResult<{ readonly queryRevision: number; readonly matchRevision: number }> {
  const queryRevision = nextRevision(state.queryRevision)
  if (!queryRevision.ok) return queryRevision
  const matchRevision = sameTabularMatch(state.query, query) ? ok(state.matchRevision) : nextRevision(state.matchRevision)
  return matchRevision.ok ? ok({ queryRevision: queryRevision.value, matchRevision: matchRevision.value }) : matchRevision
}

export const EMPTY_DETAIL_EXPANSION: readonly TabularRowID[] = Object.freeze([])

/**
 * Sets the open details. The projection's rows change with them, so its generation advances; no
 * request is issued and no source revision moves, because a detail is not part of the data asked for.
 */
export function replaceDetailExpansion(
  state: TabularState,
  detailExpansion: readonly TabularRowID[],
): TabularResult<{ readonly state: TabularState; readonly commands: readonly TabularCommand[] }> {
  if (sameIDs(state.detailExpansion, detailExpansion)) return ok(Object.freeze({ state, commands: Object.freeze([]) }))
  const projectionGeneration = nextRevision(state.projectionGeneration)
  if (!projectionGeneration.ok) return projectionGeneration
  return ok(Object.freeze({
    state: Object.freeze({ ...state, detailExpansion, projectionGeneration: projectionGeneration.value }),
    commands: Object.freeze([]),
  }))
}

export interface DataTableStateProjection {
  readonly generation: number
  readonly rows: readonly TabularProjectedRow[]
  /** Absolute position of the first projected row: what `aria-rowindex` adds to a row's local index. */
  readonly rowOffset: number
  readonly columns: TabularColumnPartitions
  /** The merged body cells of the loaded rows; `count` is 0 when no column declares a span. */
  readonly spans: TabularSpanProjection
  readonly rowSelection: TabularRowSelection
  /** How many rows can be selected and which can, for the controls that offer a selection. */
  readonly selection: TabularSelectionRules
  readonly expansion: readonly TabularGroupID[]
  /** The leaf rows whose detail is open, loaded or not. */
  readonly detailExpansion: readonly TabularRowID[]
  /** How many of `rows` are details: the term `aria-rowcount` adds for the loaded rows. */
  readonly detailRowCount: number
}

export function projectDataTableState(model: Pick<TabularModel, 'spanPolicies' | 'limits' | 'selection'>, state: TabularState): DataTableStateProjection {
  const view = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
  const columns = projectTabularColumnPartitions(state.columnState)
  const details = view === null ? null : projectTabularDetails(view, state.detailExpansion)
  return Object.freeze({
    generation: state.projectionGeneration,
    rows: details === null ? EMPTY_PROJECTED_ROWS : overlayCommittedRows(details.rows, state.commits),
    rowOffset: view === null ? 0 : getTabularRowOffset(view),
    columns,
    spans: projectTabularSpans(model, view, { partitions: columns, detailExpansion: state.detailExpansion }),
    rowSelection: state.rowSelection,
    selection: model.selection,
    expansion: state.expansion,
    detailExpansion: state.detailExpansion,
    detailRowCount: details === null ? 0 : details.count,
  })
}

/**
 * Plans and issues the request the access state calls for. A page asks for its cursor, and fails
 * with `cursor-unavailable` when its source pages by cursor and none is known. A window asks for the
 * next missing block, and for nothing when its viewport is retained; a request that only appends a
 * block keeps the accepted view current, and a request of Core inside the window ends once every block
 * it reaches is retained. `refresh` ignores retained blocks.
 */
export function issueDataTableRequest(
  model: Pick<TabularModel, 'limits' | 'windowBlockSize'>,
  state: TabularState,
  details: { readonly refresh?: boolean } = {},
): TabularResult<{ readonly state: TabularState; readonly commands: readonly TabularCommand[] }> {
  const requestRevision = nextRevision(state.requestRevision)
  if (!requestRevision.ok) return requestRevision
  let access: TabularAccessRange
  let append = false
  if (state.accessState.kind === 'page') {
    const { page, itemsPerPage } = state.accessState
    const cursor = cursorForPage(state.pageCursors, state, state.accessState)
    if (cursor === undefined) return fail('transition-rejection', 'cursor-unavailable', 'No cursor is known for the requested page.', { page })
    access = Object.freeze({ kind: 'page' as const, page, itemsPerPage, cursor })
  } else {
    const plan = planTabularWindowRequest(state, { blockSize: model.windowBlockSize, refresh: details.refresh === true, limits: model.limits })
    if (!plan.ok) return plan
    if (plan.value === null) {
      // Nothing is missing, so a failed append no longer matters: the retained blocks answer the viewport. A
      // current accepted view means the failed request only appended; a failed replacement leaves it stale.
      const settled = state.requestState.kind === 'failed' && state.acceptedViewState.kind === 'current'
        ? Object.freeze({ ...state, requestState: Object.freeze({ kind: 'ready' as const, pendingRequest: null }) })
        : state
      const accessState = settleWindowRequest(settled.accessState)
      return ok(Object.freeze({ state: accessState === settled.accessState ? settled : Object.freeze({ ...settled, accessState }), commands: Object.freeze([]) }))
    }
    access = plan.value.access
    append = plan.value.append
  }
  const request = Object.freeze({
    protocolVersion: 1 as const,
    requestID: requestRevision.value,
    sourceGeneration: state.sourceGeneration,
    queryRevision: state.queryRevision,
    expansionRevision: state.expansionRevision,
    query: state.query,
    expansion: state.expansion,
    access,
    columnSchemaRevision: state.columnSchemaRevision,
  })
  const next = Object.freeze({
    ...state,
    pageCursors: access.kind === 'page' ? keepLandingPage(state.pageCursors, state, access) : state.pageCursors,
    requestRevision: request.requestID,
    requestedQueryRevision: request.queryRevision,
    requestState: Object.freeze({ kind: 'pending' as const, pendingRequest: request }),
    acceptedViewState: append ? state.acceptedViewState : putViewAside(state.acceptedViewState, request),
  })
  return ok(Object.freeze({ state: next, commands: Object.freeze([{ type: 'request-view' as const, request }]) }))
}

/** The rows shown while another view is awaited. Only a request for another page of the same list says nothing against them. */
export function putViewAside(accepted: TabularAcceptedViewState, request: TabularRequest | null): TabularAcceptedViewState {
  if (accepted.kind === 'none') return accepted
  const { view } = accepted
  const moved = (accepted.kind === 'current' || accepted.moved) && request?.access.kind === 'page' && view.access.kind === 'page'
    && (request.access.page !== view.access.page || request.access.itemsPerPage !== view.access.itemsPerPage)
    && request.sourceGeneration === view.sourceGeneration && request.queryRevision === view.queryRevision && request.expansionRevision === view.expansionRevision
  return accepted.kind === 'stale' && accepted.moved === moved ? accepted : Object.freeze({ kind: 'stale' as const, view, moved })
}
