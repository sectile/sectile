import { asTransitionRejection, unwrap } from '@sectile/core/result'
import {
  canonicalizeTabularColumnState,
  moveTabularColumn,
  pinTabularColumn,
  projectTabularColumnPartitions,
  reconcileTabularColumns,
  resolveTabularColumnMove,
  setTabularColumnVisibility,
} from '../model/columns.js'
import {
  applyPageEvent,
  canonicalizeTabularAccessState,
  EMPTY_PAGE_CURSORS,
  forgetTabularCount,
  forgetWindowCount,
  getShownPageAccess,
  readPageAnswer,
  sameCount,
  sameTabularAccess,
  settleWindowAccess,
  settleWindowRequest,
  takeTabularAccess,
  type TabularPageReading,
} from '../model/access.js'
import { getTabularCellValue, normalizeEditValue } from '../model/cell-values.js'
import { mergeTabularWindowBlock, settleGroupedWindowTotal, windowBlocksAreCurrent } from '../model/window.js'
import { canonicalizeTabularExpansion, sameExpansion } from '../model/expansion.js'
import {
  clearTabularCellStatus,
  EMPTY_CELL_STATUSES,
  groupsAwaitingChange,
  pruneTabularCellStatuses,
  requestTabularCellReload,
  setTabularCellStatus,
} from '../model/display-status.js'
import {
  clearTabularCommit,
  EMPTY_COMMITS,
  failTabularCommit,
  getHeldCellValue,
  pendingCommitRequestIDs,
  pruneTabularCommits,
  requestTabularCommit,
  resolveTabularCommit,
} from '../model/commits.js'
import { reconcileGroupSelection, requestGroupSelection, updateGroupSelection, type GroupSelectionEvent } from '../model/group-selection.js'
import { fail, nextRevision, ok, sameIDs, sameQueryValue, validateID, visibleRowIndexOf } from '../foundation.js'
import {
  announceSettledLoad,
  EMPTY_DETAIL_EXPANSION,
  issueDataTableRequest,
  prepareControlledDataTableState,
  projectDataTableState,
  putViewAside,
  replaceDetailExpansion,
  resetAccessForQuery,
  retainDataTableModel,
  nextQueryRevisions,
  stateFollowers,
  toggleColumnSort,
  windowKeeps,
} from './table-state.js'
import { removedRowIDsOf, retainRemovedRowIDs, rowLookupOf, type TabularRowLookup } from '../source/source.view.js'
import {
  applyRowSelectionIDs,
  canonicalizeRowSelection,
  checkSelectionMode,
  collectIndexedRangeIDs,
  collectVisibleRowIDs,
  createExplicitRowSelection,
  createGroupLeafSelectionTarget,
  reconcileAuthoritativeRowRemoval,
  reconcileRowSelectionBinding,
  rejectSelectionMode,
  rowSelectionContains,
  rowSelectionScopeError,
  sameRowSelection,
  selectAllMatchingRows,
  toggleRowSelectionInMode,
} from '../model/selection.js'
import { canonicalizeTabularStateQuery, tryCreateTabularModel, tryCreateTabularState } from '../model/model.js'
import { synchronizeTabularView } from '../source/source.js'
import { applyTabularQueryEvent, sameTabularQuery } from '../source/query.js'
import type {
  TabularAccessState,
  TabularCellAddress,
  TabularColumnState,
  TabularColumnID,
  TabularColumnMoveTarget,
  TabularCommand,
  TabularControlledValues,
  TabularCount,
  TabularGroupID,
  TabularGroupSelectionAggregate,
  TabularModel,
  TabularOptions,
  TabularPinRegion,
  TabularColumnDefinition,
  TabularQuery,
  TabularQueryChangeDetails,
  TabularQueryChangeReason,
  TabularQueryEvent,
  TabularProjectedRow,
  TabularRequest,
  TabularRequestFailure,
  TabularResult,
  TabularRow,
  TabularRowID,
  TabularRowSelection,
  TabularSelectionRules,
  TabularSnapshot,
  TabularSortDirection,
  TabularSpanProjection,
  TabularState,
  TabularValueChange,
  TabularValueChangeInput,
  TabularView,
  TabularViewResponse,
  TabularWireValue,
} from '../tabular.contracts.js'

export { rowSelectionContains, getAllMatchingSelectionState, getVisibleRowsSelectionState } from '../model/selection.js'
export { getGroupSelectionState } from '../model/group-selection.js'
export type {
  TabularBulkSelectionState, TabularGroupSelectionAggregate, TabularGroupSelectionIntent, TabularGroupSelectionProjection,
  TabularGroupSelectionScope, TabularGroupSelectionState,
} from '../tabular.contracts.js'

export type DataTableState = TabularState

export interface DataTableOptions extends TabularOptions {
  readonly onQueryChange?: (query: TabularQuery, details: TabularQueryChangeDetails) => void
  readonly onRowSelectionChange?: (selection: TabularRowSelection) => void
  readonly onColumnStateChange?: (state: TabularColumnState) => void
  readonly onAccessStateChange?: (state: TabularAccessState) => void
  readonly onExpansionChange?: (expansion: readonly TabularGroupID[]) => void
  /** Called when the set of leaf rows with an open detail changes. */
  readonly onDetailExpansionChange?: (detailExpansion: readonly TabularRowID[]) => void
}

/** Query events a profile reduces beside `set-query`; `reset` stays the full profile reset. */
export type DataTableQueryEvent = Exclude<TabularQueryEvent, { readonly type: 'reset' }>

export type DataTableEvent =
  | { readonly type: 'set-query'; readonly query: TabularQuery }
  | DataTableQueryEvent
  /**
   * Advances the column through its sort cycle. An explicit `direction` states the outcome instead: the column
   * sorts that way, and `null` removes only its rule, which a column with `sortRemovable: false` keeps.
   */
  | { readonly type: 'toggle-column-sort'; readonly columnID: TabularColumnID; readonly mode: 'replace' | 'append'; readonly direction?: TabularSortDirection | null }
  | { readonly type: 'set-row-selection'; readonly selection: TabularRowSelection }
  /** Selects the row, or clears it; in `single` mode the row replaces the selection. Records the row as the anchor. */
  | { readonly type: 'toggle-row-selection'; readonly rowID: TabularRowID }
  /** Selects or clears the loaded rows from `anchorRowID` to `rowID`, and records `anchorRowID` as the anchor. */
  | { readonly type: 'set-row-selection-range'; readonly anchorRowID: TabularRowID; readonly rowID: TabularRowID; readonly selected: boolean }
  /**
   * Gives the rows from the stored anchor to `rowID` the anchor row's selected state. Without an anchor that
   * still applies it starts at `from`, selecting the range, or toggles the row when there is no `from`;
   * either way the starting row becomes the anchor.
   */
  | { readonly type: 'extend-row-selection'; readonly rowID: TabularRowID; readonly from?: TabularRowID }
  /** Selects or clears every selectable row of the current page, or the loaded blocks of a window. */
  | { readonly type: 'set-visible-rows-selected'; readonly selected: boolean }
  | { readonly type: 'clear-row-selection' }
  | { readonly type: 'select-all-matching' }
  | { readonly type: 'request-group-leaf-selection'; readonly groupID: TabularGroupID; readonly aggregate?: TabularGroupSelectionAggregate }
  | GroupSelectionEvent
  | { readonly type: 'set-column-state'; readonly columnState: TabularColumnState }
  /**
   * Moves a visible column among its siblings, the visible columns of its pin region under the same header
   * group. `previous` and `next` step by one and fail at the edge of the group; 'start' and 'end' reach it.
   */
  | { readonly type: 'move-column'; readonly columnID: TabularColumnID; readonly target: TabularColumnMoveTarget | 'previous' | 'next' }
  | { readonly type: 'set-column-visibility'; readonly columnID: TabularColumnID; readonly visible: boolean }
  | { readonly type: 'pin-column'; readonly columnID: TabularColumnID; readonly region: TabularPinRegion }
  | { readonly type: 'set-access'; readonly accessState: TabularAccessState }
  /** Shows another page. A page the source is known not to have is refused. */
  | { readonly type: 'set-page'; readonly page: number }
  /** Changes the page size and keeps the first row of the page in view. A source that pages by cursor starts over at page 1. */
  | { readonly type: 'set-items-per-page'; readonly itemsPerPage: number }
  | { readonly type: 'set-expansion'; readonly expansion: readonly TabularGroupID[] }
  /** Opens or closes one group. Without `open` it toggles what the row shows, which a pending or failed request has not changed. */
  | { readonly type: 'set-row-expanded'; readonly rowID: TabularGroupID; readonly open?: boolean }
  /** Replaces the leaf rows whose detail is open. It issues no request and advances no revision. */
  | { readonly type: 'set-detail-expansion'; readonly detailExpansion: readonly TabularRowID[] }
  /** Opens or closes the detail of one leaf row, or toggles it when `open` is omitted. A group row has none. */
  | { readonly type: 'set-row-detail-expanded'; readonly rowID: TabularRowID; readonly open?: boolean }
  /**
   * Groups by the column, or ungroups it when it already groups: the descriptor uses the column's
   * `groupPolicy` (default `equals`) and a new level goes last. The column needs the `group` capability.
   */
  | { readonly type: 'toggle-column-group'; readonly columnID: TabularColumnID }
  /**
   * Commits new values. Tabular fills each change's `baseValue` from the accepted view (unless the caller
   * captured one) and its `mode` from the column, and issues one `request-value-commit` command for the lot.
   * The columns need the `edit` capability and the rows must be loaded.
   */
  | { readonly type: 'commit-values'; readonly changes: readonly TabularValueChangeInput[] }
  /** The host wrote every change of the commit `requestID`. */
  | { readonly type: 'resolve-value-commit'; readonly requestID: number }
  /** The host could not write the commit; `cells` limits the failure to those cells and saves the rest. */
  | { readonly type: 'fail-value-commit'; readonly requestID: number; readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }
  /** Forgets the saved or failed marker of a cell. A pending cell keeps its marker. */
  | { readonly type: 'clear-value-commit'; readonly cell: TabularCellAddress }
  /** The host reports a cell whose value loads or failed on its own; `error` is kept for `error` only. */
  | { readonly type: 'set-cell-status'; readonly cell: TabularCellAddress; readonly status: 'loading' | 'error'; readonly error?: unknown; readonly sourceGeneration?: number }
  | { readonly type: 'clear-cell-status'; readonly cell: TabularCellAddress; readonly sourceGeneration?: number }
  /** Ask the host to load a cell again, through the command of the same name. */
  | { readonly type: 'request-cell-reload'; readonly cell: TabularCellAddress }
  | { readonly type: 'request-view' }
  | { readonly type: 'replace-source' }
  | { readonly type: 'reset' }

export type DataTableCommand = TabularCommand

export interface DataTableUpdate {
  readonly snapshot: TabularSnapshot
  readonly commands: readonly DataTableCommand[]
}

export interface DataTableProjection {
  readonly generation: number
  readonly rows: readonly TabularProjectedRow[]
  /** Absolute position of the first projected row; window views with retained blocks carry positions in their gaps. */
  readonly rowOffset: number
  readonly columns: {
    readonly start: readonly string[]
    readonly center: readonly string[]
    readonly end: readonly string[]
  }
  /** The merged body cells of the loaded rows; `count` is 0 when no column declares a span. */
  readonly spans: TabularSpanProjection
  readonly rowSelection: TabularRowSelection
  /** How many rows can be selected and which can; the bulk controls read it. */
  readonly selection: TabularSelectionRules
  readonly expansion: readonly TabularGroupID[]
  /** The leaf rows whose detail is open, loaded or not. */
  readonly detailExpansion: readonly TabularRowID[]
  /** How many of `rows` are details; `aria-rowcount` adds them to the total. */
  readonly detailRowCount: number
}

export interface TabularAbandonOptions {
  /** `false` leaves the table on the page that was asked for, for a host that stops answering without a person canceling. */
  readonly goBack?: boolean
}

export interface DataTableController {
  getSnapshot(): TabularSnapshot
  getProjection(): DataTableProjection
  dispatch(event: DataTableEvent, expectedRevision?: number): TabularResult<DataTableUpdate>
  synchronizeView(response: TabularViewResponse): TabularResult<TabularSnapshot>
  syncControlledValues(values: TabularControlledValues): TabularResult<TabularSnapshot>
  requestView(): TabularResult<TabularSnapshot>
  /** Report that the pending request failed; the accepted view stays. Retrying is `request-view`. */
  failRequest(requestID: number, details: TabularRequestFailure): TabularResult<TabularSnapshot>
  /** Cancel the pending request, keeping the accepted view. A move to another page goes back to the page whose rows are shown. */
  abandonRequest(requestID: number, options?: TabularAbandonOptions): TabularResult<TabularSnapshot>
  subscribeCommands(listener: (command: DataTableCommand) => void): () => void
  attachRequestExecutor(listener: (command: Extract<DataTableCommand, { readonly type: 'request-view' }>) => void): TabularResult<() => void>
  dispose(): void
}

export function createDataTable(options: DataTableOptions): DataTableController {
  return unwrap(tryCreateDataTable(options))
}

export function tryCreateDataTable(options: DataTableOptions): TabularResult<DataTableController> {
  const model = tryCreateTabularModel(options)
  if (!model.ok) return model
  const state = tryCreateTabularState(model.value)
  if (!state.ok) return state
  const scopeError = rowSelectionScopeError(state.value.rowSelection, state.value.sourceGeneration, state.value.matchRevision)
  if (scopeError !== null) return fail('construction', scopeError, 'Initial row selection does not match the initial source and query.')
  const requested = issueDataTableRequest(model.value, state.value)
  if (!requested.ok) return requested
  return ok(new DataTableRuntime(options, model.value, Object.freeze({ revision: 0, state: requested.value.state })))
}

export function applyDataTableEvent(
  model: TabularModel,
  snapshot: TabularSnapshot,
  event: DataTableEvent,
  expectedRevision: number = snapshot.revision,
): TabularResult<DataTableUpdate> {
  const proposed = proposeDataTableEvent(model, snapshot, event, expectedRevision)
  if (!proposed.ok) return proposed
  const state = reconcileGroupSelection(snapshot.state, proposed.value.snapshot.state, event.type === 'reset')
  if (!state.ok || state.value === proposed.value.snapshot.state) return state.ok ? proposed : state
  return ok(Object.freeze({ snapshot: Object.freeze({ revision: proposed.value.snapshot.revision, state: state.value }), commands: proposed.value.commands }))
}

function proposeDataTableEvent(
  model: TabularModel,
  snapshot: TabularSnapshot,
  event: DataTableEvent,
  expectedRevision: number,
): TabularResult<DataTableUpdate> {
  if (expectedRevision !== snapshot.revision || !Number.isSafeInteger(expectedRevision)) {
    return fail('transition-rejection', 'stale-revision', 'Expected DataTable revision is stale.', {
      expectedRevision,
      currentRevision: snapshot.revision,
    })
  }
  const revision = nextRevision(snapshot.revision)
  if (!revision.ok) return revision
  // Every event path reports a rejected transition, whichever validator produced the failure.
  const reduced = asTransitionRejection(reduceDataTableEvent(model, snapshot.state, event))
  if (!reduced.ok) return reduced
  return ok(Object.freeze({
    snapshot: Object.freeze({ revision: revision.value, state: reduced.value.state }),
    commands: reduced.value.commands,
  }))
}

/** What the selection and the open details still name once rows left the source. */
type RemainingRows = Pick<TabularState, 'rowSelection' | 'detailExpansion'>

class DataTableRuntime implements DataTableController {
  readonly #options: DataTableOptions
  readonly #model: TabularModel
  #snapshot: TabularSnapshot
  readonly #listeners = new Set<(command: DataTableCommand) => void>()
  #executor: ((command: Extract<DataTableCommand, { readonly type: 'request-view' }>) => void) | null = null
  /** Tells the rows of the source that answered last, when that source holds all of its rows. */
  #hasRow: TabularRowLookup | undefined
  #disposed = false
  /** How many of the values that a view is asked by still have to be told to their owners. */
  #untold = 0
  /** Whether an owner answered with such a value before all of them were told. */
  #holdsView = false

  public constructor(options: DataTableOptions, model: TabularModel, snapshot: TabularSnapshot) {
    this.#options = options
    this.#model = model
    this.#snapshot = snapshot
    retainDataTableModel(this, model)
  }

  public getSnapshot(): TabularSnapshot { return this.#snapshot }

  public getProjection(): DataTableProjection { return projectDataTableState(this.#model, this.#snapshot.state) }

  public dispatch(event: DataTableEvent, expectedRevision: number = this.#snapshot.revision): TabularResult<DataTableUpdate> {
    if (this.#disposed) return dataTableDisposed('dispatch events')
    const previous = this.#snapshot
    const proposed = proposeDataTableEvent(this.#model, previous, event, expectedRevision)
    if (!proposed.ok) return proposed
    if (this.#disposed) return dataTableDisposed('dispatch events')
    if (this.#snapshot !== previous) return fail('transition-rejection', 'stale-revision', 'The event was superseded during admission.')
    const before = previous.state
    let proposedState = proposed.value.snapshot.state
    const { controlled } = this.#model
    const awaitsQuery = controlled.query && !sameTabularQuery(proposedState.query, before.query)
    const awaitsAccess = controlled.accessState && !sameTabularAccess(proposedState.accessState, before.accessState)
    const awaitsExpansion = controlled.expansion && !sameExpansion(proposedState.expansion, before.expansion)
    const committed = this.#keepControlled(before, proposedState)
    let committedState = committed
    let candidateCommands = proposed.value.commands
    if (awaitsQuery || awaitsAccess || awaitsExpansion) {
      candidateCommands = candidateCommands.filter((command) => command.type !== 'request-view')
      if (event.type === 'replace-source' || event.type === 'reset') {
        // The rows of the former source are gone whatever the owners decide, so what they hold now is asked for.
        const requested = issueDataTableRequest(this.#model, committed)
        if (!requested.ok) return requested
        committedState = requested.value.state
        candidateCommands = [...candidateCommands, ...requested.value.commands]
      } else {
        // The first page belongs to the proposed query, so a table that owns its page goes there when the query arrives.
        if (awaitsQuery && !controlled.accessState) proposedState = Object.freeze({ ...proposedState, accessState: before.accessState })
        // Until the owner of the page answers, the rows shown and the request under way are those of the former query.
        const requeried = !awaitsQuery && committed.queryRevision !== before.queryRevision
        const { acceptedViewState } = before
        committedState = Object.freeze({
          ...committed,
          accessState: awaitsQuery || awaitsExpansion ? before.accessState : committed.accessState,
          requestRevision: before.requestRevision,
          requestedQueryRevision: before.requestedQueryRevision,
          requestState: requeried ? IDLE_REQUEST : before.requestState,
          acceptedViewState: requeried ? putViewAside(acceptedViewState, null) : acceptedViewState,
          ...(awaitsQuery ? { queryRevision: before.queryRevision, matchRevision: before.matchRevision, rowSelection: before.rowSelection } : {}),
          ...(awaitsExpansion ? { expansionRevision: before.expansionRevision } : {}),
        })
      }
    }
    const state = reconcileGroupSelection(before, committedState, event.type === 'reset')
    if (!state.ok) return state
    const snapshot = Object.freeze({ revision: proposed.value.snapshot.revision, state: state.value })
    this.#snapshot = snapshot
    stateFollowers.get(this)?.(snapshot)
    const commands = Object.freeze(candidateCommands.filter((command) => (
      command.type !== 'request-view'
      || snapshot.state.requestState.pendingRequest?.requestID === command.request.requestID
    )))
    const update = Object.freeze({ snapshot, commands })
    let firstError: unknown
    let hasError = false
    try { this.#emit(commands) }
    catch (error) { hasError = true; firstError = error }
    for (const tell of [() => this.#notifyControlled(before, proposedState, event), () => this.#askForHeldView()]) {
      try { tell() }
      catch (error) {
        if (!hasError) { hasError = true; firstError = error }
      }
    }
    if (hasError) throw firstError
    return ok(update)
  }

  public synchronizeView(response: TabularViewResponse): TabularResult<TabularSnapshot> {
    if (this.#disposed) return dataTableDisposed('synchronize view responses')
    const pending = this.#snapshot.state.requestState.pendingRequest
    if (pending === null) return fail('transition-rejection', 'stale-request', 'No request is pending for this response.')
    const currentView = this.#snapshot.state.acceptedViewState.kind === 'none' ? null : this.#snapshot.state.acceptedViewState.view
    const normalized = synchronizeTabularView(pending, response, currentView, this.#model.limits)
    if (!normalized.ok) return normalized
    if (this.#disposed) return dataTableDisposed('synchronize view responses')
    if (this.#snapshot.state.requestState.pendingRequest !== pending) return fail(
      'transition-rejection', 'stale-request', 'The response request was superseded during normalization.',
    )
    const former = this.#snapshot.state.accessState
    const page = normalized.value.access.kind === 'page' ? readPageAnswer(this.#snapshot.state, normalized.value, this.#model.limits) : null
    if (page !== null && !page.ok) return page
    if (page?.value.redirected === true) return this.#followRedirect(page.value, normalized.value)
    const view = page === null ? this.#mergeWindowBlock(normalized.value) : ok(withCounts(normalized.value, page.value.counts))
    if (!view.ok) return view
    const settledAccess = page?.value.accessState ?? (former.kind === 'window' ? settleWindowAccess(former, normalized.value, view.value) : former)
    // A window that leaves the rows it asked for is a move, which an owner that controls the access decides.
    const moved = settledAccess.kind === 'window' && former.kind === 'window' && settledAccess.window.start !== former.window.start
    const accessState = moved && this.#model.controlled.accessState ? forgetTabularCount(former) : settledAccess
    const previousColumnState = this.#snapshot.state.columnState
    // A source replacement drops the view but keeps the column state of the schema it answered. The
    // state's own order is that schema's column set, so the user's order, hiding and pinning carry
    // over to every column the next schema still has, whether the model or the source defined them.
    const previousColumns = currentView?.columnSchema.columns
      ?? (previousColumnState.order.map((id) => ({ id })) as readonly TabularColumnDefinition[])
    const columnState = reconcileTabularColumns(
      previousColumns,
      previousColumnState,
      view.value.columnSchema.columns,
      this.#model.limits,
      view.value.columnSchema.headers,
    )
    if (!columnState.ok) return columnState
    const projectionChanged = !sameProjection(this.#snapshot.state, view.value, columnState.value)
    const projectionGeneration = projectionChanged
      ? nextRevision(this.#snapshot.state.projectionGeneration)
      : ok(this.#snapshot.state.projectionGeneration)
    if (!projectionGeneration.ok) return projectionGeneration
    const { state: kept, remaining } = this.#withoutRemovedRows(normalized.value)
    const chosen = { accessState: moved ? settleWindowRequest(settledAccess) : undefined, ...remaining }
    const settled = announceSettledLoad(Object.freeze({
      ...kept,
      columnState: columnState.value,
      accessState,
      columnSchemaRevision: view.value.columnSchema.revision,
      requestState: Object.freeze({ kind: 'ready' as const, pendingRequest: null }),
      acceptedViewState: Object.freeze({ kind: 'current' as const, view: view.value }),
      pageCursors: page?.value.pageCursors ?? this.#snapshot.state.pageCursors,
      projectionGeneration: projectionGeneration.value,
    }), false)
    if (accessState.kind !== 'window') return this.#settle(settled, chosen)
    const answered = { state: Object.freeze({ ...settled.state, accessState: settleWindowRequest(accessState) }), commands: settled.commands }
    // A window whose viewport still lacks blocks asks for the next one; nothing is delayed in between.
    const chained = moved && this.#model.controlled.accessState ? null : issueDataTableRequest(this.#model, settled.state)
    return this.#settle(chained?.ok === true
      ? { state: chained.value.state, commands: [...settled.commands, ...chained.value.commands] }
      : answered, chosen)
  }

  /**
   * The current state without what it holds about rows the source removed: those the answer names, and those that the
   * source of the answer before held and this one does not. An owner keeps what it holds and is told what `remaining`
   * rows its selection and open details name. Cost: one lookup per row held, and only when the source changed.
   */
  #withoutRemovedRows(answered: TabularView): { readonly state: TabularState; readonly remaining: RemainingRows } {
    const state = this.#snapshot.state
    const former = this.#hasRow
    const hasRow = rowLookupOf(answered)
    this.#hasRow = hasRow
    let removedRowIDs = removedRowIDsOf(answered)
    if (former !== undefined && hasRow !== undefined && former !== hasRow) {
      const { rowSelection } = state
      const held = new Set<TabularRowID>([
        ...(rowSelection.kind === 'explicit-rows' ? rowSelection.rowIDs : rowSelection.excludedRowIDs),
        ...state.commits.rows.keys(), ...state.cellStatuses.rows.keys(), ...state.detailExpansion,
      ])
      const gone = [...held].filter((id) => former(id) && !hasRow(id))
      if (gone.length > 0) removedRowIDs = [...removedRowIDs, ...gone]
    }
    const pruned = pruneTabularCommits(state, removedRowIDs)
    const remaining = {
      rowSelection: reconcileAuthoritativeRowRemoval(state.rowSelection, removedRowIDs),
      detailExpansion: pruneDetailExpansion(state.detailExpansion, removedRowIDs),
    }
    return {
      remaining,
      state: {
        ...state,
        commits: pruned.commits,
        commitCellCount: pruned.commitCellCount,
        cellStatuses: pruneTabularCellStatuses(state.cellStatuses, removedRowIDs),
        rowSelection: this.#model.controlled.rowSelection ? state.rowSelection : remaining.rowSelection,
        detailExpansion: this.#model.controlled.detailExpansion ? state.detailExpansion : remaining.detailExpansion,
      },
    }
  }

  /**
   * The source has no such page, as when rows left since it was chosen. The page in its place is asked for, and the
   * accepted view stays until it answers. An owner that controls the access decides the page.
   */
  #followRedirect(
    { accessState, pageCursors }: TabularPageReading,
    answered: TabularView,
  ): TabularResult<TabularSnapshot> {
    const { state: kept, remaining } = this.#withoutRemovedRows(answered)
    const state = { ...kept, pageCursors }
    if (this.#model.controlled.accessState) {
      // The owner decides the page alone. The count that the answer disproved is gone, whatever page that is.
      const uncounted = { ...state, accessState: forgetTabularCount(state.accessState) }
      return this.#settle({ state: Object.freeze({ ...uncounted, requestState: settledRequest(uncounted) }), commands: [] }, { accessState, ...remaining })
    }
    const requested = issueDataTableRequest(this.#model, Object.freeze({ ...state, accessState }))
    return requested.ok ? this.#settle(requested.value, { accessState, ...remaining }) : requested
  }

  /** Flat window responses join the retained blocks; every other response is the whole view. */
  #mergeWindowBlock(view: TabularView): TabularResult<TabularView> {
    const state = this.#snapshot.state
    if (view.access.kind !== 'window') return ok(view)
    const viewport = state.accessState.kind === 'window' ? state.accessState.window : null
    if (state.query.groups.length > 0) {
      const settled = settleGroupedWindowTotal(view, viewport?.total ?? null)
      return ok(settled === view ? view : retainRemovedRowIDs(settled, removedRowIDsOf(view), visibleRowIndexOf(view).indexes))
    }
    const removed = removedRowIDsOf(view)
    const merged = mergeTabularWindowBlock(windowBlocksAreCurrent(state), view, removed, {
      blockSize: this.#model.windowBlockSize,
      viewportStart: viewport?.start ?? 0,
      viewportSize: viewport?.size ?? 0,
      maxRetainedWindowRows: this.#model.limits.maxRetainedWindowRows,
      keep: windowKeeps.get(this)?.(),
    })
    return merged.ok ? ok(retainRemovedRowIDs(merged.value.view, removed, merged.value.indexes)) : merged
  }

  public failRequest(requestID: number, details: TabularRequestFailure): TabularResult<TabularSnapshot> {
    if (this.#disposed) return dataTableDisposed('fail requests')
    const state = this.#snapshot.state
    const pending = state.requestState.pendingRequest
    if (pending?.requestID !== requestID) return fail('transition-rejection', 'stale-request', 'Request ID does not identify the active request.')
    return this.#settle(announceSettledLoad(Object.freeze({
      ...state,
      accessState: settleWindowRequest(state.accessState),
      requestState: Object.freeze({
        kind: 'failed' as const,
        pendingRequest: null,
        failedRequest: pending,
        error: details.error,
        retryable: details.retryable !== false,
        failedGroups: groupsAwaitingChange(pending, state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view),
      }),
    }), true))
  }

  public syncControlledValues(values: TabularControlledValues): TabularResult<TabularSnapshot> {
    if (this.#disposed) return dataTableDisposed('synchronize controlled values')
    const former = this.#snapshot.state
    const prepared = prepareControlledDataTableState(this.#model, former, values)
    if (!prepared.ok) return prepared
    const { state, asks } = prepared.value
    // The query and the page of one event reach their owners one after the other, and only both together say what to ask for.
    const holds = asks !== null && this.#untold > 0
    if (holds) this.#holdsView = true
    const requested = asks === null || holds ? null : issueDataTableRequest(this.#model, state)
    if (requested?.ok === false && asks === 'changed') return requested
    const settled = requested?.ok === true ? requested.value
      : { state: holds ? Object.freeze({ ...state, requestState: IDLE_REQUEST, acceptedViewState: putViewAside(state.acceptedViewState, null) }) : state, commands: [] }
    // What follows from a value of the owner in the values of the table is news to the application.
    return this.#settle(settled, {
      accessState: this.#model.controlled.accessState || sameTabularAccess(former.accessState, state.accessState) ? undefined : state.accessState,
      ...(this.#model.controlled.rowSelection ? {} : { rowSelection: state.rowSelection }),
    })
  }

  /** Asks for the view that was held while the owners were told of an event, unless one is on its way. */
  #askForHeldView(): void {
    if (!this.#holdsView || this.#untold > 0 || this.#disposed) return
    this.#holdsView = false
    if (this.#snapshot.state.requestState.pendingRequest !== null) return
    const requested = issueDataTableRequest(this.#model, this.#snapshot.state)
    if (requested.ok) this.#settle(requested.value)
  }

  public requestView(): TabularResult<TabularSnapshot> {
    const update = this.dispatch({ type: 'request-view' })
    return update.ok ? ok(update.value.snapshot) : update
  }

  public abandonRequest(requestID: number, { goBack = true }: TabularAbandonOptions = {}): TabularResult<TabularSnapshot> {
    if (this.#disposed) return dataTableDisposed('abandon requests')
    const state = this.#snapshot.state
    if (state.requestState.pendingRequest?.requestID !== requestID) return fail('transition-rejection', 'stale-request', 'Request ID does not identify the active request.')
    const shown = goBack ? getShownPageAccess(state) : null
    if (shown === null || this.#model.controlled.accessState) {
      const abandoned = { ...state, accessState: settleWindowRequest(state.accessState), requestState: settledRequest(state) }
      return this.#settle({ state: Object.freeze(abandoned), commands: [] }, { accessState: shown ?? undefined })
    }
    // The rows on the screen are those of the page the table goes back to. They are as current as they were when it left.
    const accepted = state.acceptedViewState.kind === 'stale' && state.acceptedViewState.moved ? Object.freeze({ kind: 'current' as const, view: state.acceptedViewState.view }) : state.acceptedViewState
    const restored = { ...state, accessState: shown, acceptedViewState: accepted }
    return this.#settle({ state: Object.freeze({ ...restored, requestState: settledRequest(restored) }), commands: [] }, { accessState: shown })
  }

  public subscribeCommands(listener: (command: DataTableCommand) => void): () => void {
    if (!this.#disposed) this.#listeners.add(listener)
    let active = true
    return () => { if (active) { active = false; this.#listeners.delete(listener) } }
  }

  public attachRequestExecutor(listener: (command: Extract<DataTableCommand, { readonly type: 'request-view' }>) => void): TabularResult<() => void> {
    if (this.#disposed) return dataTableDisposed('attach request executors')
    if (this.#executor !== null) return fail('construction', 'duplicate-source-executor', 'Only one request executor may attach to a DataTable controller.')
    this.#executor = listener
    const pending = this.#snapshot.state.requestState.pendingRequest
    if (pending !== null) {
      try {
        listener(Object.freeze({ type: 'request-view', request: pending }))
      } catch (error) {
        if (this.#executor === listener) this.#executor = null
        throw error
      }
    }
    let active = true
    return ok(() => { if (active) { active = false; if (this.#executor === listener) this.#executor = null } })
  }

  public dispose(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.#listeners.clear()
    this.#executor = null
  }

  /** `chosen` are the values that the table changed itself, which a table with an owner only proposes. */
  #settle(
    settled: { readonly state: TabularState; readonly commands: readonly DataTableCommand[] },
    chosen: { readonly accessState?: TabularAccessState | undefined } & Partial<RemainingRows> = {},
  ): TabularResult<TabularSnapshot> {
    const { rowSelection: formerSelection, detailExpansion: formerDetails } = this.#snapshot.state
    const replaced = this.#replaceState(settled.state)
    if (!replaced.ok) return replaced
    const { accessState, rowSelection = formerSelection, detailExpansion = formerDetails } = chosen
    if (settled.commands.length > 0) this.#emit(settled.commands)
    if (rowSelection !== formerSelection) this.#options.onRowSelectionChange?.(rowSelection)
    if (accessState !== undefined) this.#options.onAccessStateChange?.(accessState)
    if (detailExpansion !== formerDetails) this.#options.onDetailExpansionChange?.(detailExpansion)
    // A listener may have changed the table in turn.
    return ok(this.#snapshot)
  }

  #replaceState(state: TabularState): TabularResult<TabularSnapshot> {
    const revision = nextRevision(this.#snapshot.revision)
    if (!revision.ok) return revision
    const prepared = reconcileGroupSelection(this.#snapshot.state, state)
    if (!prepared.ok) return prepared
    const snapshot = Object.freeze({ revision: revision.value, state: prepared.value })
    this.#snapshot = snapshot
    stateFollowers.get(this)?.(snapshot)
    return ok(snapshot)
  }

  /** The proposed state with the values that an owner holds. The count beside an access is not one of them. */
  #keepControlled(current: TabularState, proposed: TabularState): TabularState {
    let kept = proposed
    for (const key of ['query', 'rowSelection', 'columnState', 'expansion', 'detailExpansion'] as const) {
      if (this.#model.controlled[key]) kept = Object.freeze({ ...kept, [key]: current[key] })
    }
    if (!this.#model.controlled.accessState || sameTabularAccess(proposed.accessState, current.accessState)) return kept
    const counted = proposed.queryRevision === current.queryRevision && proposed.sourceGeneration === current.sourceGeneration
    return Object.freeze({ ...kept, accessState: counted ? current.accessState : forgetTabularCount(current.accessState) })
  }

  #notifyControlled(previous: TabularState, proposed: TabularState, event: DataTableEvent): void {
    const callbacks = {
      query: (query: TabularQuery) => this.#options.onQueryChange?.(query, { reason: queryChangeReason(event, previous.query) }),
      rowSelection: this.#options.onRowSelectionChange,
      columnState: this.#options.onColumnStateChange,
      accessState: this.#options.onAccessStateChange,
      expansion: this.#options.onExpansionChange,
      detailExpansion: this.#options.onDetailExpansionChange,
    }
    let firstError: unknown
    let hasError = false
    const changed = (['query', 'rowSelection', 'columnState', 'accessState', 'expansion', 'detailExpansion'] as const).filter((key) => proposed[key] !== previous[key]
      && (key !== 'accessState' || !sameTabularAccess(proposed.accessState, previous.accessState))
      && (key !== 'expansion' || !sameExpansion(proposed.expansion, previous.expansion)))
    const asked = changed.filter((key) => (key === 'query' || key === 'accessState' || key === 'expansion') && this.#model.controlled[key])
    this.#untold += asked.length
    for (const key of changed) {
      if (asked.includes(key)) this.#untold -= 1
      try { callbacks[key]?.(proposed[key] as never) }
      catch (error) {
        if (!hasError) { hasError = true; firstError = error }
      }
    }
    if (hasError) throw firstError
  }

  #emit(commands: readonly DataTableCommand[]): void {
    const listeners = [...this.#listeners]
    const executor = this.#executor
    let firstError: unknown
    let failed = false
    for (const command of commands) {
      for (const listener of listeners) {
        try {
          listener(command)
        } catch (error) {
          if (!failed) { failed = true; firstError = error }
        }
      }
      if (command.type === 'request-view' && executor !== null) {
        try {
          executor(command)
        } catch (error) {
          if (!failed) { failed = true; firstError = error }
        }
      }
    }
    if (failed) throw firstError
  }
}

function dataTableDisposed<T>(operation: string): TabularResult<T> {
  return fail('transition-rejection', 'controller-disposed', `Disposed DataTable controller cannot ${operation}.`)
}

type SelectionEvent = Extract<DataTableEvent, {
  readonly type: 'set-row-selection' | 'toggle-row-selection' | 'set-row-selection-range' | 'extend-row-selection'
    | 'set-visible-rows-selected' | 'clear-row-selection' | 'select-all-matching'
}>
type Reduction = TabularResult<{ readonly state: TabularState; readonly commands: readonly DataTableCommand[] }>

const SELECTION_EVENTS: ReadonlySet<string> = new Set([
  'set-row-selection', 'toggle-row-selection', 'set-row-selection-range', 'extend-row-selection',
  'set-visible-rows-selected', 'clear-row-selection', 'select-all-matching',
])
const NO_ROW_INDEXES: ReadonlyMap<TabularRowID, number> = new Map()
const NO_ROWS: readonly TabularRow[] = Object.freeze([])
const ZERO_COUNT: TabularCount = Object.freeze({ kind: 'known', value: 0 })
const UNKNOWN_COUNT: TabularCount = Object.freeze({ kind: 'unknown' })

/** The anchor, while it applies: same source and query, and its row loaded. One lookup in the retained index. */
function currentAnchor(state: TabularState, view: TabularView | null): TabularRowID | null {
  const anchor = state.selectionAnchor
  return anchor !== null && view !== null && anchor.sourceGeneration === state.sourceGeneration
    && anchor.queryRevision === state.queryRevision && visibleRowIndexOf(view).indexes.has(anchor.rowID) ? anchor.rowID : null
}

/**
 * Every selection event ends here. A gesture of one row (toggle) is the only one a `single` selection
 * accepts; rows the host calls unselectable are rejected as a toggle and skipped in a range or a bulk event.
 * Cost: O(1) for a toggle in a `single` or explicit selection with no exceptions to merge, otherwise
 * O(e + k log k) for e retained exceptions and k rows the gesture covers, and the covered rows are bounded
 * by `maxRows`; an anchor lookup is one map read.
 */
function reduceSelectionEvent(model: TabularModel, state: TabularState, event: SelectionEvent): Reduction {
  const { limits, selection: rules } = model
  const view = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
  const settle = (rowSelection: TabularRowSelection, anchorRowID: TabularRowID | null, announce: TabularCommand | null): Reduction => {
    const kept = state.selectionAnchor
    const anchored = anchorRowID === null || (kept !== null && kept.rowID === anchorRowID
      && kept.sourceGeneration === state.sourceGeneration && kept.queryRevision === state.queryRevision)
      ? kept : Object.freeze({ rowID: anchorRowID, sourceGeneration: state.sourceGeneration, queryRevision: state.queryRevision })
    const unchanged = sameRowSelection(state.rowSelection, rowSelection)
    return ok(Object.freeze({
      state: unchanged && anchored === state.selectionAnchor ? state : Object.freeze({
        ...state, rowSelection: unchanged ? state.rowSelection : rowSelection, selectionAnchor: anchored,
      }),
      commands: Object.freeze(announce === null || unchanged ? [] : [announce]),
    }))
  }
  const announceRows = (selected: boolean, count: number): TabularCommand => Object.freeze({
    type: 'announce-selection' as const, change: selected ? 'select' as const : 'deselect' as const, count: Object.freeze({ kind: 'known' as const, value: count }),
  })
  if (event.type === 'set-row-selection') {
    const valid = canonicalizeRowSelection(event.selection, limits)
    if (!valid.ok) return valid
    const held = checkSelectionMode(rules, valid.value)
    if (!held.ok) return held
    const scopeError = rowSelectionScopeError(valid.value, state.sourceGeneration, state.matchRevision)
    if (scopeError !== null) return fail('transition-rejection', scopeError, 'Row selection does not match the active source and query.')
    return settle(valid.value, null, null)
  }
  if (event.type === 'toggle-row-selection') {
    const selection = toggleRowSelectionInMode(state.rowSelection, event.rowID, rules, limits)
    return selection.ok ? settle(selection.value, event.rowID, null) : selection
  }
  if (event.type === 'clear-row-selection') {
    const selection = createExplicitRowSelection([], limits)
    return selection.ok ? settle(selection.value, null, Object.freeze({ type: 'announce-selection' as const, change: 'clear' as const, count: ZERO_COUNT })) : selection
  }
  const bulk = rejectSelectionMode(rules, true)
  if (!bulk.ok) return bulk
  if (event.type === 'select-all-matching') {
    const selection = selectAllMatchingRows(state.sourceGeneration, state.matchRevision, limits)
    return selection.ok ? settle(selection.value, null, Object.freeze({
      type: 'announce-selection' as const, change: 'all-matching' as const, count: view?.matchingLeafCount ?? UNKNOWN_COUNT,
    })) : selection
  }
  let ids: TabularResult<readonly TabularRowID[]>
  let selected: boolean
  let anchor: TabularRowID | null = null
  if (event.type === 'set-visible-rows-selected') {
    if (typeof event.selected !== 'boolean') return fail('transition-rejection', 'invalid-data-table-event', 'Selecting the visible rows needs a boolean selected state.')
    selected = event.selected
    ids = ok(collectVisibleRowIDs(view, rules.isRowSelectable))
  } else {
    const indexes = view === null ? NO_ROW_INDEXES : visibleRowIndexOf(view).indexes
    const rows = view?.rows ?? NO_ROWS
    if (event.type === 'set-row-selection-range') {
      if (typeof event.selected !== 'boolean') return fail('transition-rejection', 'invalid-data-table-event', 'A selected range needs a boolean selected state.')
      selected = event.selected
      anchor = event.anchorRowID
      ids = collectIndexedRangeIDs(rows, indexes, event.anchorRowID, event.rowID, selected, limits, rules.isRowSelectable, false)
    } else {
      const stored = currentAnchor(state, view)
      anchor = stored ?? event.from ?? null
      // Nothing to extend from: the row starts a range of its own.
      if (anchor === null) {
        const toggled = toggleRowSelectionInMode(state.rowSelection, event.rowID, rules, limits)
        return toggled.ok ? settle(toggled.value, event.rowID, null) : toggled
      }
      selected = stored === null || rowSelectionContains(state.rowSelection, stored)
      ids = collectIndexedRangeIDs(rows, indexes, anchor, event.rowID, selected, limits, rules.isRowSelectable, true)
    }
  }
  if (!ids.ok) return ids
  const applied = applyRowSelectionIDs(state.rowSelection, ids.value, selected, limits)
  // A group is never selected itself, so a range that starts on one must not leave it as the anchor: the
  // next extend would read the group as unselected and take the whole range back.
  return applied.ok ? settle(applied.value, isLeafRow(view, anchor) ? anchor : null, announceRows(selected, ids.value.length)) : applied
}

/**
 * Drops the open details of rows the source reports removed. Nothing is removed in the common case,
 * which costs only the length check; otherwise one pass over the details, bounded by the ceiling.
 */
function pruneDetailExpansion(detailExpansion: readonly TabularRowID[], removedRowIDs: readonly TabularRowID[]): readonly TabularRowID[] {
  if (detailExpansion.length === 0 || removedRowIDs.length === 0) return detailExpansion
  const removed = new Set(removedRowIDs)
  const kept = detailExpansion.filter((id) => !removed.has(id))
  return kept.length === detailExpansion.length ? detailExpansion : Object.freeze(kept)
}

function isLeafRow(view: TabularView | null, rowID: TabularRowID | null): boolean {
  if (view === null || rowID === null) return false
  const index = visibleRowIndexOf(view).indexes.get(rowID)
  return index !== undefined && view.rows[index]?.kind === 'leaf'
}

function reduceDataTableEvent(
  model: TabularModel,
  state: TabularState,
  event: DataTableEvent,
): TabularResult<{ readonly state: TabularState; readonly commands: readonly DataTableCommand[] }> {
  if (typeof event !== 'object' || event === null) {
    return fail('transition-rejection', 'invalid-data-table-event', 'DataTable event must be a recognized event object.')
  }
  if (event.type === 'commit-values') return commitValues(model, state, event.changes)
  if (event.type === 'resolve-value-commit') {
    const next = resolveTabularCommit(state, event.requestID)
    return next.ok ? withoutCommands(next.value) : next
  }
  if (event.type === 'fail-value-commit') {
    const failed = failTabularCommit(state, event)
    return failed.ok
      ? ok(Object.freeze({ state: failed.value.state, commands: Object.freeze([{ type: 'announce-commit-failure' as const, cell: failed.value.cell, count: failed.value.count }]) }))
      : failed
  }
  if (event.type === 'clear-value-commit') {
    const checked = checkEditCell(state, event.cell, model.limits)
    return checked.ok ? withoutCommands(clearTabularCommit(state, event.cell)) : checked
  }
  if (event.type === 'set-cell-status') {
    const next = setTabularCellStatus(state, event, model.limits)
    return next.ok ? withoutCommands(next.value) : next
  }
  if (event.type === 'clear-cell-status') {
    const next = clearTabularCellStatus(state, event, model.limits)
    return next.ok ? withoutCommands(next.value) : next
  }
  if (event.type === 'request-cell-reload') {
    const command = requestTabularCellReload(state, event.cell, model.limits)
    return command.ok ? ok(Object.freeze({ state, commands: Object.freeze([command.value]) })) : command
  }
  if (SELECTION_EVENTS.has(event.type)) return reduceSelectionEvent(model, state, event as SelectionEvent)
  if (event.type === 'request-group-leaf-selection') {
    const bulk = rejectSelectionMode(model.selection, true)
    if (!bulk.ok) return bulk
    if (event.aggregate !== undefined) return requestGroupSelection(state, event.groupID, event.aggregate, model.limits)
    const target = createGroupLeafSelectionTarget(state.rowSelection, event.groupID, state.sourceGeneration, state.matchRevision, model.limits)
    return target.ok ? ok(Object.freeze({ state, commands: Object.freeze([{ type: 'request-bulk-selection' as const, target: target.value }]) })) : target
  }
  if (event.type === 'sync-group-membership-revision' || event.type === 'resolve-group-leaf-selection' || event.type === 'fail-group-leaf-selection') {
    const next = updateGroupSelection(state, event, model.limits)
    return next.ok ? withoutCommands(next.value) : next
  }
  if (event.type === 'set-column-state') return applyColumnState(model, state, ok(event.columnState))
  if ((event.type === 'set-column-visibility' || event.type === 'pin-column') && !state.columnState.order.includes(event.columnID)) {
    return fail('transition-rejection', 'invalid-data-table-event', 'The column must exist in the Tabular model.', { columnID: event.columnID })
  }
  if (event.type === 'set-column-visibility' && typeof event.visible !== 'boolean') {
    return fail('transition-rejection', 'invalid-data-table-event', 'A column is shown or hidden by a boolean.', { columnID: event.columnID })
  }
  if (event.type === 'pin-column' && event.region !== 'start' && event.region !== 'center' && event.region !== 'end') {
    return fail('transition-rejection', 'invalid-data-table-event', 'A column is pinned to start, center or end.', { region: event.region })
  }
  if (event.type === 'set-column-visibility') return applyColumnState(model, state, ok(setTabularColumnVisibility(state.columnState, event.columnID, event.visible)))
  if (event.type === 'pin-column') return applyColumnState(model, state, ok(pinTabularColumn(state.columnState, event.columnID, event.region)))
  if (event.type === 'move-column') {
    const target = resolveTabularColumnMove(state.columnState, activeColumnSchema(model, state).headers, event.columnID, event.target)
    if (!target.ok) return target
    if (target.value === null) return withoutCommands(state)
    const applied = applyColumnState(model, state, moveTabularColumn(state.columnState, event.columnID, target.value))
    if (!applied.ok) {
      // A move that breaks a header group is a move that cannot happen.
      return applied.error.code === 'invalid-header-node'
        ? fail('transition-rejection', 'invalid-column-move', applied.error.message, applied.error.details)
        : applied
    }
    if (applied.value.state === state) return applied
    const partitions = projectTabularColumnPartitions(applied.value.state.columnState)
    const visible = [...partitions.start, ...partitions.center, ...partitions.end]
    return ok(Object.freeze({
      state: applied.value.state,
      commands: Object.freeze([{ type: 'announce-column-move' as const, columnID: event.columnID, index: visible.indexOf(event.columnID) + 1, count: visible.length }]),
    }))
  }
  if (event.type === 'set-access') {
    const accessState = canonicalizeTabularAccessState(event.accessState, model.limits)
    if (!accessState.ok) return accessState
    const asked = takeTabularAccess(state.accessState, accessState.value)
    if (isAnswered(state) && sameTabularAccess(state.accessState, asked)) return withoutCommands(state)
    return requestAfter(model, Object.freeze({ ...state, accessState: asked }))
  }
  if (event.type === 'set-page' || event.type === 'set-items-per-page') {
    const accessState = applyPageEvent(state, event, model.limits)
    if (!accessState.ok) return accessState
    return accessState.value === state.accessState ? withoutCommands(state) : requestAfter(model, Object.freeze({ ...state, accessState: accessState.value }))
  }
  if (event.type === 'set-query') {
    if (event.query === null || typeof event.query !== 'object') return fail('transition-rejection', 'invalid-data-table-event', 'set-query needs a query.')
    return changeQuery(model, state, ok(event.query))
  }
  if (event.type === 'toggle-column-sort') {
    const column = activeColumnSchema(model, state).columns.find((candidate) => candidate.id === event.columnID)
    if (column === undefined) {
      return fail('transition-rejection', 'invalid-query-descriptor', 'Sort column must exist in the Tabular model.', { columnID: event.columnID })
    }
    const sort = toggleColumnSort(state.query.sort, column, { mode: event.mode, limit: model.sortRuleLimit, direction: event.direction })
    return sort.ok ? changeQuery(model, state, applyTabularQueryEvent(state.query, { type: 'set-sort', sort: sort.value }, model.limits)) : sort
  }
  if (event.type === 'toggle-column-group') {
    const column = activeColumnSchema(model, state).columns.find((candidate) => candidate.id === event.columnID)
    if (column === undefined) {
      return fail('transition-rejection', 'invalid-query-descriptor', 'Group column must exist in the Tabular model.', { columnID: event.columnID })
    }
    const grouped = state.query.groups.some((group) => group.columnID === event.columnID)
    const groups = grouped
      ? state.query.groups.filter((group) => group.columnID !== event.columnID)
      : [...state.query.groups, { id: event.columnID, columnID: event.columnID, policy: column.groupPolicy ?? 'equals' }]
    return changeQuery(model, state, applyTabularQueryEvent(state.query, { type: 'set-groups', groups }, model.limits))
  }
  if (QUERY_EVENT_REASONS.has(event.type)) {
    return changeQuery(model, state, applyTabularQueryEvent(state.query, event as DataTableQueryEvent, model.limits))
  }
  if (event.type === 'set-expansion') return changeExpansion(model, state, event.expansion)
  if (event.type === 'set-row-expanded') {
    if (event.open !== undefined && typeof event.open !== 'boolean') return fail('transition-rejection', 'invalid-data-table-event', 'open must be a boolean when stated.', { rowID: event.rowID })
    const view = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
    const row = view?.rows[visibleRowIndexOf(view).indexes.get(event.rowID) ?? -1]
    if (row?.kind === 'leaf') return fail('transition-rejection', 'invalid-data-table-event', 'Only a group row can expand.', { rowID: event.rowID })
    const requested = state.expansion.includes(event.rowID)
    // A pending or failed request keeps the view, so a toggle goes by what the row shows and not by what was asked for.
    const open = event.open ?? !(row?.kind === 'group' ? row.expanded : requested)
    return changeExpansion(model, state, open === requested ? state.expansion
      : open ? [...state.expansion, event.rowID] : state.expansion.filter((id) => id !== event.rowID))
  }
  if (event.type === 'set-detail-expansion') {
    const detailExpansion = canonicalizeTabularExpansion(event.detailExpansion, model.limits)
    return detailExpansion.ok ? replaceDetailExpansion(state, detailExpansion.value) : detailExpansion
  }
  if (event.type === 'set-row-detail-expanded') {
    const view = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
    if (event.open !== undefined && typeof event.open !== 'boolean') {
      return fail('transition-rejection', 'invalid-data-table-event', 'open must be a boolean when stated.', { rowID: event.rowID })
    }
    // A row that is not loaded may still hold a detail, which shows when it loads; a group row never does.
    if (view !== null && view.rows[visibleRowIndexOf(view).indexes.get(event.rowID) ?? -1]?.kind === 'group') {
      return fail('transition-rejection', 'invalid-data-table-event', 'Only a leaf row can have a detail.', { rowID: event.rowID })
    }
    const open = event.open ?? !state.detailExpansion.includes(event.rowID)
    if (open === state.detailExpansion.includes(event.rowID)) return withoutCommands(state)
    const next = open ? [...state.detailExpansion, event.rowID] : state.detailExpansion.filter((id) => id !== event.rowID)
    const detailExpansion = canonicalizeTabularExpansion(next, model.limits)
    return detailExpansion.ok ? replaceDetailExpansion(state, detailExpansion.value) : detailExpansion
  }
  if (event.type === 'replace-source') {
    const sourceGeneration = nextRevision(state.sourceGeneration)
    if (!sourceGeneration.ok) return sourceGeneration
    return withCancelledCommits(state, requestAfter(model, withPresentValues(state, {
      ...state,
      commits: EMPTY_COMMITS,
      commitCellCount: 0,
      sourceGeneration: sourceGeneration.value,
      rowSelection: reconcileRowSelectionBinding(state.rowSelection, sourceGeneration.value, state.matchRevision, true),
      expansion: Object.freeze([]),
      detailExpansion: EMPTY_DETAIL_EXPANSION,
      expansionRevision: 0,
      acceptedViewState: Object.freeze({ kind: 'none' }),
      columnSchemaRevision: 0,
      // The rows belong to the former source, and a cursor of it would lead nowhere in this one.
      accessState: resetAccessForQuery(state.accessState),
      pageCursors: EMPTY_PAGE_CURSORS,
      announcedLoad: null,
      cellStatuses: EMPTY_CELL_STATUSES,
    })))
  }
  if (event.type === 'reset') {
    const initial = tryCreateTabularState(model)
    if (!initial.ok) return initial
    // Commit and request IDs keep counting and the source generation advances, so an answer to a
    // commit, a request or a cell status from before the reset can never match a later one.
    const sourceGeneration = nextRevision(state.sourceGeneration)
    if (!sourceGeneration.ok) return sourceGeneration
    return withCancelledCommits(state, requestAfter(model, withPresentValues(state, {
      ...initial.value,
      commitRevision: state.commitRevision,
      requestRevision: state.requestRevision,
      sourceGeneration: sourceGeneration.value,
      rowSelection: reconcileRowSelectionBinding(initial.value.rowSelection, sourceGeneration.value, initial.value.matchRevision, false),
    })))
  }
  if (event.type === 'request-view') return requestAfter(model, Object.freeze({ ...state, accessState: forgetWindowCount(state.accessState) }), { refresh: true })
  return fail('transition-rejection', 'invalid-data-table-event', 'DataTable event type is not recognized.')
}

/** A state made anew with the present value wherever the two are equal, so only what changed is told. */
function withPresentValues(present: TabularState, next: TabularState): TabularState {
  return Object.freeze({
    ...next,
    query: sameTabularQuery(present.query, next.query) ? present.query : next.query,
    rowSelection: sameRowSelection(present.rowSelection, next.rowSelection) ? present.rowSelection : next.rowSelection,
    columnState: sameColumnProjection(present.columnState, next.columnState) ? present.columnState : next.columnState,
    detailExpansion: sameIDs(present.detailExpansion, next.detailExpansion) ? present.detailExpansion : next.detailExpansion,
  })
}

/** A replacement that drops commits tells the host which pending ones to stop working on. */
function withCancelledCommits(previous: TabularState, replaced: Reduction): Reduction {
  if (!replaced.ok || previous.commitCellCount === 0) return replaced
  const requestIDs = pendingCommitRequestIDs(previous.commits)
  if (requestIDs.length === 0) return replaced
  return ok(Object.freeze({
    state: replaced.value.state,
    commands: Object.freeze([{ type: 'cancel-value-commits' as const, requestIDs }, ...replaced.value.commands]),
  }))
}

function checkEditCell(state: TabularState, cell: TabularCellAddress, limits: Pick<TabularModel['limits'], 'maxIDCodeUnits'>): TabularResult<true> {
  const rowError = validateID(cell?.rowID, 'rowID', limits)
  if (rowError !== null) return { ok: false, error: rowError }
  const columnError = validateID(cell.columnID, 'columnID', limits)
  if (columnError !== null) return { ok: false, error: columnError }
  return ok(true)
}

/**
 * Turns `commit-values` into one retained request and its command. Cost: O(c) for c changes plus the
 * request's own cost in `requestTabularCommit`; each row is one index lookup and each column one map read.
 */
function commitValues(model: TabularModel, state: TabularState, inputs: readonly TabularValueChangeInput[]): Reduction {
  if (!Array.isArray(inputs) || inputs.length === 0) {
    return fail('transition-rejection', 'invalid-data-table-event', 'commit-values needs at least one change.')
  }
  const view = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
  const columns = new Map(activeColumnSchema(model, state).columns.map((column) => [column.id, column]))
  const indexes = view === null ? NO_ROW_INDEXES : visibleRowIndexOf(view).indexes
  const seen = new Map<TabularRowID, Set<TabularColumnID>>()
  const changes: TabularValueChange[] = []
  for (const input of inputs) {
    if (input === null || typeof input !== 'object') return fail('transition-rejection', 'invalid-data-table-event', 'A change must be an object.')
    const checked = checkEditCell(state, input.cell, model.limits)
    if (!checked.ok) return checked
    const { rowID, columnID } = input.cell
    const value = normalizeEditValue(input.value, input.cell, model.limits)
    if (!value.ok) return value
    const base = input.baseValue === undefined ? null : normalizeEditValue(input.baseValue, input.cell, model.limits)
    if (base !== null && !base.ok) return base
    const column = columns.get(columnID)
    if (column === undefined) return fail('transition-rejection', 'invalid-data-table-event', 'Committed column must exist in the Tabular model.', { columnID })
    if (column.capabilities?.includes('edit') !== true) {
      return fail('transition-rejection', 'missing-column-capability', 'Committed column must declare the edit capability.', { columnID })
    }
    const row = view?.rows[indexes.get(rowID) ?? -1]
    if (row?.kind !== 'leaf') return fail('transition-rejection', 'invalid-edit-target', 'Committed row must be a loaded leaf row.', { cell: input.cell })
    let columnsOfRow = seen.get(rowID)
    if (columnsOfRow === undefined) seen.set(rowID, columnsOfRow = new Set())
    if (columnsOfRow.has(columnID)) return fail('transition-rejection', 'invalid-data-table-event', 'A commit may change a cell once.', { cell: input.cell })
    columnsOfRow.add(columnID)
    const accepted = getTabularCellValue(row.cells, columnID)
    // A value the cell already holds changes nothing, so it asks for nothing.
    if (sameQueryValue(value.value, getHeldCellValue(state, input.cell, row))) continue
    changes.push(Object.freeze({
      cell: Object.freeze({ rowID, columnID }),
      value: value.value,
      baseValue: base === null ? accepted : base.value,
      mode: column.commit ?? 'pessimistic' as const,
    }))
  }
  if (changes.length === 0) return withoutCommands(state)
  const requested = requestTabularCommit(state, Object.freeze(changes), model.limits)
  if (!requested.ok) return requested
  return ok(Object.freeze({
    state: requested.value.state,
    commands: Object.freeze([{ type: 'request-value-commit' as const, requestID: requested.value.requestID, scope: state.sourceGeneration, changes: Object.freeze(changes) }]),
  }))
}

/** Accepts a proposed column state against the active schema; every column event ends here. */
function applyColumnState(
  model: TabularModel,
  state: TabularState,
  proposed: TabularResult<TabularColumnState>,
): TabularResult<{ readonly state: TabularState; readonly commands: readonly DataTableCommand[] }> {
  if (!proposed.ok) return proposed
  const schema = activeColumnSchema(model, state)
  const columnState = canonicalizeTabularColumnState(proposed.value, schema.columns, schema.headers)
  if (!columnState.ok) return columnState
  if (sameColumnProjection(state.columnState, columnState.value)) return withoutCommands(state)
  const projectionGeneration = nextRevision(state.projectionGeneration)
  if (!projectionGeneration.ok) return projectionGeneration
  return ok(Object.freeze({
    state: Object.freeze({
      ...state,
      columnState: columnState.value,
      projectionGeneration: projectionGeneration.value,
    }),
    commands: Object.freeze([]),
  }))
}

const QUERY_EVENT_REASONS: ReadonlyMap<string, TabularQueryChangeReason> = new Map([
  ['set-sort', 'sort'],
  ['toggle-column-sort', 'sort'],
  ['set-filters', 'filter'],
  ['set-filter', 'filter'],
  ['remove-filter', 'filter'],
  ['clear-filters', 'filter'],
  ['set-groups', 'group'],
  ['toggle-column-group', 'group'],
  ['set-aggregates', 'aggregate'],
  ['set-pivots', 'pivot'],
])

/** Global filters are the search box; everything else a filter event touches is a column filter. */
function queryChangeReason(event: DataTableEvent, previous: TabularQuery): TabularQueryChangeReason {
  const reason = QUERY_EVENT_REASONS.get(event.type) ?? 'replace'
  if (reason !== 'filter') return reason
  const global = event.type === 'set-filter'
    ? event.filter.scope === 'global'
    : event.type === 'remove-filter'
      ? previous.filters.some((filter) => filter.id === event.id && filter.scope === 'global')
      : event.type === 'clear-filters' && event.scope === 'global'
  return global ? 'search' : 'filter'
}

function changeQuery(
  model: TabularModel,
  state: TabularState,
  proposed: TabularResult<TabularQuery>,
): TabularResult<{ readonly state: TabularState; readonly commands: readonly DataTableCommand[] }> {
  if (!proposed.ok) return proposed
  const query = canonicalizeTabularStateQuery(model, proposed.value, state)
  if (!query.ok) return query
  if (sameTabularQuery(state.query, query.value)) return withoutCommands(state)
  const revisions = nextQueryRevisions(state, query.value)
  if (!revisions.ok) return revisions
  return requestAfter(model, Object.freeze({
    ...state,
    query: query.value,
    ...revisions.value,
    rowSelection: reconcileRowSelectionBinding(state.rowSelection, state.sourceGeneration, revisions.value.matchRevision, false),
    accessState: resetAccessForQuery(state.accessState),
  }))
}

function activeColumnSchema(model: TabularModel, state: TabularState): Pick<TabularModel, 'columns' | 'headers'> {
  return state.acceptedViewState.kind === 'none'
    ? model
    : state.acceptedViewState.view.columnSchema
}

function changeExpansion(model: TabularModel, state: TabularState, requested: readonly TabularGroupID[]): TabularResult<{ readonly state: TabularState; readonly commands: readonly DataTableCommand[] }> {
  const expansion = canonicalizeTabularExpansion(requested, model.limits)
  if (!expansion.ok) return expansion
  // A failed or canceled request for this expansion is retried by asking again.
  if (sameExpansion(expansion.value, state.expansion)) return isAnswered(state) ? withoutCommands(state) : requestAfter(model, state)
  const expansionRevision = nextRevision(state.expansionRevision)
  return expansionRevision.ok
    ? requestAfter(model, Object.freeze({ ...state, expansion: expansion.value, expansionRevision: expansionRevision.value, accessState: forgetWindowCount(state.accessState) }))
    : expansionRevision
}

/** Whether the rows shown, or those on their way, are what the state asks for. */
function isAnswered({ requestState, acceptedViewState }: TabularState): boolean {
  return requestState.pendingRequest !== null || acceptedViewState.kind === 'current'
}

/** An update that issues no command: a change a request does not follow, or none at all. */
function withoutCommands(state: TabularState): TabularResult<{ readonly state: TabularState; readonly commands: readonly DataTableCommand[] }> {
  return ok(Object.freeze({ state, commands: Object.freeze([]) }))
}

function requestAfter(
  model: TabularModel,
  state: TabularState,
  details?: { readonly refresh?: boolean },
): TabularResult<{ readonly state: TabularState; readonly commands: readonly DataTableCommand[] }> {
  const requested = issueDataTableRequest(model, state, details)
  return requested.ok ? ok(Object.freeze({ state: requested.value.state, commands: requested.value.commands })) : requested
}

const IDLE_REQUEST: TabularState['requestState'] = Object.freeze({ kind: 'idle', pendingRequest: null })

/** A table that waits for nothing: ready with rows that answer its state, and idle without them. */
function settledRequest(state: Pick<TabularState, 'acceptedViewState'>): TabularState['requestState'] {
  return state.acceptedViewState.kind === 'current' ? Object.freeze({ kind: 'ready', pendingRequest: null }) : IDLE_REQUEST
}

function withCounts(view: TabularView, counts: TabularPageReading['counts']): TabularView {
  return sameCount(view.visibleRowCount, counts.visibleRowCount) && sameCount(view.matchingLeafCount, counts.matchingLeafCount)
    ? view
    : retainRemovedRowIDs(Object.freeze({ ...view, ...counts }), removedRowIDsOf(view), visibleRowIndexOf(view).indexes)
}

function sameProjection(
  state: TabularState,
  view: TabularView,
  columns: TabularColumnState,
): boolean {
  const currentView = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
  const previousRows = currentView?.rows ?? []
  return sameBlocks(currentView, view)
    && previousRows.length === view.rows.length
    && previousRows.every((row, index) => {
      const next = view.rows[index]
      return row.id === next?.id
        && (row.kind === 'group' && row.contextOnly === true)
          === (next?.kind === 'group' && next.contextOnly === true)
    })
    && sameColumnProjection(state.columnState, columns)
}

/**
 * Blocks and the total decide where gaps sit, so a change in either changes the projection. A
 * grouped window is one run, so its start decides the leading gap.
 */
function sameBlocks(previous: TabularView | null, next: TabularView): boolean {
  const left = previous?.windowBlocks ?? null
  const right = next.windowBlocks
  if (left === null && right === null) {
    if (next.access.kind !== 'window') return previous === null || previous.access.kind !== 'window'
    return previous !== null && previous.access.kind === 'window'
      && previous.access.start === next.access.start && sameTotal(previous, next)
  }
  if (left === null || right === null) return false
  return sameTotal(previous!, next) && left.length === right.length && left.every((block, index) => block.start === right[index]!.start && block.count === right[index]!.count)
}

function sameTotal(left: TabularView, right: TabularView): boolean {
  return left.visibleRowCount.kind === right.visibleRowCount.kind
    && (right.visibleRowCount.kind !== 'known' || (left.visibleRowCount as { readonly value: number }).value === right.visibleRowCount.value)
}

function sameColumnProjection(left: TabularColumnState, right: TabularColumnState): boolean {
  return sameIDs(left.order, right.order)
    && sameIDs(left.hidden, right.hidden)
    && sameIDs(left.pinnedStart, right.pinnedStart)
    && sameIDs(left.pinnedEnd, right.pinnedEnd)
}

export type {
  TabularAccessState,
  TabularCellAddress,
  TabularColumnState,
  TabularControlledValues,
  TabularQuery,
  TabularRequest,
  TabularRequestFailure,
  TabularRowSelection,
  TabularSnapshot,
  TabularViewResponse,
  TabularWireValue,
} from '../tabular.contracts.js'
