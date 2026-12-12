import { createPaginationModel, tryCreatePaginationState } from '@sectile/core/pagination'
import { unwrap } from '@sectile/core/result'
import { canonicalizeTabularColumnState, projectTabularColumnPartitions, reconcileTabularColumns } from '../model/columns.js'
import { canonicalizeTabularAccessState } from '../model/access.js'
import { canonicalizeTabularExpansion } from '../model/expansion.js'
import { reconcileGroupSelection, requestGroupSelection, updateGroupSelection, type GroupSelectionEvent } from '../model/group-selection.js'
import { fail, nextRevision, ok } from '../foundation.js'
import {
  announceSettledLoad,
  issueDataTableRequest,
  prepareControlledDataTableState,
  projectDataTableState,
  resetAccessForQuery,
  retainDataTableModel,
  toggleColumnSort,
} from './table-state.js'
import { removedRowIDsOf, visibleRowIndexOf } from '../source/source.view.js'
import {
  canonicalizeRowSelection,
  createGroupLeafSelectionTarget,
  reconcileAuthoritativeRowRemoval,
  reconcileRowSelectionBinding,
  rowSelectionScopeError,
  sameRowSelection,
  selectAllMatchingRows,
  setIndexedVisibleRowSelectionRange,
  toggleExplicitRowSelection,
} from '../model/selection.js'
import { canonicalizeTabularStateQuery, tryCreateTabularModel, tryCreateTabularState } from '../model/model.js'
import { synchronizeTabularView } from '../source/source.js'
import { applyTabularQueryEvent, sameTabularQuery } from '../source/query.js'
import type {
  TabularAccessState,
  TabularCellAddress,
  TabularColumnState,
  TabularColumnID,
  TabularCommand,
  TabularControlledValues,
  TabularGroupID,
  TabularGroupSelectionAggregate,
  TabularModel,
  TabularOptions,
  TabularQuery,
  TabularQueryChangeDetails,
  TabularQueryChangeReason,
  TabularQueryEvent,
  TabularRequest,
  TabularRequestFailure,
  TabularResult,
  TabularRow,
  TabularRowID,
  TabularRowSelection,
  TabularSnapshot,
  TabularState,
  TabularViewResponse,
  TabularWireValue,
} from '../tabular.contracts.js'

export { rowSelectionContains, getAllMatchingSelectionState } from '../model/selection.js'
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
}

/** Query events a profile reduces beside `set-query`; `reset` stays the full profile reset. */
export type DataTableQueryEvent = Exclude<TabularQueryEvent, { readonly type: 'reset' }>

export type DataTableEvent =
  | { readonly type: 'set-query'; readonly query: TabularQuery }
  | DataTableQueryEvent
  | { readonly type: 'toggle-column-sort'; readonly columnID: TabularColumnID; readonly mode: 'replace' | 'append' }
  | { readonly type: 'set-row-selection'; readonly selection: TabularRowSelection }
  | { readonly type: 'toggle-row-selection'; readonly rowID: TabularRowID }
  | { readonly type: 'set-row-selection-range'; readonly anchorRowID: TabularRowID; readonly rowID: TabularRowID; readonly selected: boolean }
  | { readonly type: 'select-all-matching' }
  | { readonly type: 'request-group-leaf-selection'; readonly groupID: TabularGroupID; readonly aggregate?: TabularGroupSelectionAggregate }
  | GroupSelectionEvent
  | { readonly type: 'set-column-state'; readonly columnState: TabularColumnState }
  | { readonly type: 'set-access'; readonly accessState: TabularAccessState }
  | { readonly type: 'set-expansion'; readonly expansion: readonly TabularGroupID[] }
  | { readonly type: 'request-value-commit'; readonly cell: TabularCellAddress; readonly value: TabularWireValue }
  | { readonly type: 'request-view' }
  | { readonly type: 'replace-source' }
  | { readonly type: 'reset' }

export type DataTableCommand =
  | TabularCommand
  | { readonly type: 'request-value-commit'; readonly cell: TabularCellAddress; readonly value: TabularWireValue }

export interface DataTableUpdate {
  readonly snapshot: TabularSnapshot
  readonly commands: readonly DataTableCommand[]
}

export interface DataTableProjection {
  readonly generation: number
  readonly rows: readonly TabularRow[]
  readonly columns: {
    readonly start: readonly string[]
    readonly center: readonly string[]
    readonly end: readonly string[]
  }
  readonly rowSelection: TabularRowSelection
  readonly expansion: readonly TabularGroupID[]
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
  /** Cancel the pending request, keeping the accepted view. */
  abandonRequest(requestID: number): TabularResult<TabularSnapshot>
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
  const scopeError = rowSelectionScopeError(state.value.rowSelection, state.value.sourceGeneration, state.value.queryRevision)
  if (scopeError !== null) return fail('construction', scopeError, 'Initial row selection does not match the initial source and query.')
  const requested = issueDataTableRequest(state.value)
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
  const reduced = reduceDataTableEvent(model, snapshot.state, event)
  if (!reduced.ok) return reduced
  return ok(Object.freeze({
    snapshot: Object.freeze({ revision: revision.value, state: reduced.value.state }),
    commands: reduced.value.commands,
  }))
}

class DataTableRuntime implements DataTableController {
  readonly #options: DataTableOptions
  readonly #model: TabularModel
  #snapshot: TabularSnapshot
  readonly #listeners = new Set<(command: DataTableCommand) => void>()
  #executor: ((command: Extract<DataTableCommand, { readonly type: 'request-view' }>) => void) | null = null
  #disposed = false

  public constructor(options: DataTableOptions, model: TabularModel, snapshot: TabularSnapshot) {
    this.#options = options
    this.#model = model
    this.#snapshot = snapshot
    retainDataTableModel(this, model)
  }

  public getSnapshot(): TabularSnapshot { return this.#snapshot }

  public getProjection(): DataTableProjection { return projectDataTableState(this.#snapshot.state) }

  public dispatch(event: DataTableEvent, expectedRevision: number = this.#snapshot.revision): TabularResult<DataTableUpdate> {
    if (this.#disposed) return dataTableDisposed('dispatch events')
    const previous = this.#snapshot
    const proposed = proposeDataTableEvent(this.#model, previous, event, expectedRevision)
    if (!proposed.ok) return proposed
    if (this.#disposed) return dataTableDisposed('dispatch events')
    if (this.#snapshot !== previous) return fail('transition-rejection', 'stale-revision', 'The event was superseded during admission.')
    const before = previous.state
    const proposedState = proposed.value.snapshot.state
    const controlledRequestProposal = (
      (this.#model.controlled.query && proposedState.query !== before.query)
      || (this.#model.controlled.accessState && proposedState.accessState !== before.accessState)
      || (this.#model.controlled.expansion && proposedState.expansion !== before.expansion)
    )
    const reconciled = this.#reconcileControlled(before, proposed.value.snapshot.state)
    if (!reconciled.ok) return reconciled
    const committedState = controlledRequestProposal
      ? Object.freeze({
          ...reconciled.value,
          requestRevision: before.requestRevision,
          requestState: before.requestState,
          acceptedViewState: before.acceptedViewState,
          ...((this.#model.controlled.query && proposedState.query !== before.query)
            ? { queryRevision: before.queryRevision, rowSelection: before.rowSelection }
            : {}),
          ...((this.#model.controlled.expansion && proposedState.expansion !== before.expansion)
            ? { expansionRevision: before.expansionRevision }
            : {}),
        })
      : reconciled.value
    const candidateCommands = controlledRequestProposal
      ? proposed.value.commands.filter((command) => command.type !== 'request-view')
      : proposed.value.commands
    const state = reconcileGroupSelection(before, committedState, event.type === 'reset')
    if (!state.ok) return state
    const snapshot = Object.freeze({ revision: proposed.value.snapshot.revision, state: state.value })
    this.#snapshot = snapshot
    const commands = Object.freeze(candidateCommands.filter((command) => (
      command.type !== 'request-view'
      || snapshot.state.requestState.pendingRequest?.requestID === command.request.requestID
    )))
    const update = Object.freeze({ snapshot, commands })
    let firstError: unknown
    let hasError = false
    try { this.#emit(commands) }
    catch (error) { hasError = true; firstError = error }
    try { this.#notifyControlled(before, proposedState, event) }
    catch (error) {
      if (!hasError) { hasError = true; firstError = error }
    }
    if (hasError) throw firstError
    return ok(update)
  }

  public synchronizeView(response: TabularViewResponse): TabularResult<TabularSnapshot> {
    if (this.#disposed) return dataTableDisposed('synchronize view responses')
    const pending = this.#snapshot.state.requestState.pendingRequest
    if (pending === null) return fail('transition-rejection', 'stale-request', 'No request is pending for this response.')
    const currentView = this.#snapshot.state.acceptedViewState.kind === 'none' ? null : this.#snapshot.state.acceptedViewState.view
    const view = synchronizeTabularView(pending, response, currentView, this.#model.limits)
    if (!view.ok) return view
    if (this.#disposed) return dataTableDisposed('synchronize view responses')
    if (this.#snapshot.state.requestState.pendingRequest !== pending) return fail(
      'transition-rejection', 'stale-request', 'The response request was superseded during normalization.',
    )
    const previousColumns = currentView?.columnSchema.columns ?? this.#model.columns
    let previousColumnState = this.#snapshot.state.columnState
    if (currentView === null) {
      // A source replacement drops the view but keeps the column state of its schema. Without a view
      // the state is only comparable with the model's own columns, so a state of another schema starts over.
      const modelIDs = new Set(previousColumns.map((column) => column.id))
      if (previousColumnState.order.length !== modelIDs.size || previousColumnState.order.some((id) => !modelIDs.has(id))) {
        const initial = tryCreateTabularState(this.#model)
        if (!initial.ok) return initial
        previousColumnState = initial.value.columnState
      }
    }
    const columnState = reconcileTabularColumns(
      previousColumns,
      previousColumnState,
      view.value.columnSchema.columns,
      this.#model.limits,
      view.value.columnSchema.headers,
    )
    if (!columnState.ok) return columnState
    const accessState = synchronizeAccess(this.#snapshot.state.accessState, view.value)
    if (!accessState.ok) return accessState
    const projectionChanged = !sameProjection(this.#snapshot.state, view.value, columnState.value)
    const projectionGeneration = projectionChanged
      ? nextRevision(this.#snapshot.state.projectionGeneration)
      : ok(this.#snapshot.state.projectionGeneration)
    if (!projectionGeneration.ok) return projectionGeneration
    const settled = announceSettledLoad(Object.freeze({
      ...this.#snapshot.state,
      columnState: columnState.value,
      accessState: accessState.value,
      columnSchemaRevision: view.value.columnSchema.revision,
      rowSelection: reconcileAuthoritativeRowRemoval(this.#snapshot.state.rowSelection, removedRowIDsOf(view.value)),
      requestState: Object.freeze({ kind: 'ready' as const, pendingRequest: null }),
      acceptedViewState: Object.freeze({ kind: 'current' as const, view: view.value }),
      projectionGeneration: projectionGeneration.value,
    }), false)
    return this.#settle(settled)
  }

  public failRequest(requestID: number, details: TabularRequestFailure): TabularResult<TabularSnapshot> {
    if (this.#disposed) return dataTableDisposed('fail requests')
    const state = this.#snapshot.state
    const pending = state.requestState.pendingRequest
    if (pending?.requestID !== requestID) return fail('transition-rejection', 'stale-request', 'Request ID does not identify the active request.')
    return this.#settle(announceSettledLoad(Object.freeze({
      ...state,
      requestState: Object.freeze({
        kind: 'failed' as const,
        pendingRequest: null,
        failedRequest: pending,
        error: details.error,
        retryable: details.retryable !== false,
      }),
    }), true))
  }

  public syncControlledValues(values: TabularControlledValues): TabularResult<TabularSnapshot> {
    if (this.#disposed) return dataTableDisposed('synchronize controlled values')
    const prepared = prepareControlledDataTableState(this.#model, this.#snapshot.state, values)
    if (!prepared.ok) return prepared
    const replaced = this.#replaceState(prepared.value.state)
    if (replaced.ok && prepared.value.commands.length > 0) this.#emit(prepared.value.commands)
    return replaced
  }

  public requestView(): TabularResult<TabularSnapshot> {
    const update = this.dispatch({ type: 'request-view' })
    return update.ok ? ok(update.value.snapshot) : update
  }

  public abandonRequest(requestID: number): TabularResult<TabularSnapshot> {
    if (this.#disposed) return dataTableDisposed('abandon requests')
    const state = this.#snapshot.state
    if (state.requestState.pendingRequest?.requestID !== requestID) return fail('transition-rejection', 'stale-request', 'Request ID does not identify the active request.')
    const ready = state.acceptedViewState.kind === 'current'
    return this.#replaceState(Object.freeze({
      ...state,
      requestState: ready
        ? Object.freeze({ kind: 'ready' as const, pendingRequest: null })
        : Object.freeze({ kind: 'idle' as const, pendingRequest: null }),
    }))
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

  #settle(settled: { readonly state: TabularState; readonly commands: readonly DataTableCommand[] }): TabularResult<TabularSnapshot> {
    const replaced = this.#replaceState(settled.state)
    if (replaced.ok && settled.commands.length > 0) this.#emit(settled.commands)
    return replaced
  }

  #replaceState(state: TabularState): TabularResult<TabularSnapshot> {
    const revision = nextRevision(this.#snapshot.revision)
    if (!revision.ok) return revision
    const prepared = reconcileGroupSelection(this.#snapshot.state, state)
    if (!prepared.ok) return prepared
    this.#snapshot = Object.freeze({ revision: revision.value, state: prepared.value })
    return ok(this.#snapshot)
  }

  #reconcileControlled(current: TabularState, proposed: TabularState): TabularResult<TabularState> {
    let reconciled = proposed
    for (const key of ['query', 'rowSelection', 'columnState', 'accessState', 'expansion'] as const) {
      if (this.#model.controlled[key]) reconciled = Object.freeze({ ...reconciled, [key]: current[key] })
    }
    return ok(reconciled)
  }

  #notifyControlled(previous: TabularState, proposed: TabularState, event: DataTableEvent): void {
    const callbacks = {
      query: (query: TabularQuery) => this.#options.onQueryChange?.(query, { reason: queryChangeReason(event, previous.query) }),
      rowSelection: this.#options.onRowSelectionChange,
      columnState: this.#options.onColumnStateChange,
      accessState: this.#options.onAccessStateChange,
      expansion: this.#options.onExpansionChange,
    }
    let firstError: unknown
    let hasError = false
    for (const key of ['query', 'rowSelection', 'columnState', 'accessState', 'expansion'] as const) {
      if (proposed[key] === previous[key]) continue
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

function reduceDataTableEvent(
  model: TabularModel,
  state: TabularState,
  event: DataTableEvent,
): TabularResult<{ readonly state: TabularState; readonly commands: readonly DataTableCommand[] }> {
  if (typeof event !== 'object' || event === null) {
    return fail('transition-rejection', 'invalid-data-table-event', 'DataTable event must be a recognized event object.')
  }
  if (event.type === 'request-value-commit') return ok(Object.freeze({ state, commands: Object.freeze([event]) }))
  if (event.type === 'request-group-leaf-selection') {
    if (event.aggregate !== undefined) return requestGroupSelection(state, event.groupID, event.aggregate, model.limits)
    const target = createGroupLeafSelectionTarget(state.rowSelection, event.groupID, state.sourceGeneration, state.queryRevision, model.limits)
    return target.ok ? ok(Object.freeze({ state, commands: Object.freeze([{ type: 'request-bulk-selection' as const, target: target.value }]) })) : target
  }
  if (event.type === 'sync-group-membership-revision' || event.type === 'resolve-group-leaf-selection' || event.type === 'fail-group-leaf-selection') {
    return ok(Object.freeze({ state: updateGroupSelection(state, event, model.limits), commands: Object.freeze([]) }))
  }
  if (event.type === 'set-row-selection') {
    const valid = canonicalizeRowSelection(event.selection, model.limits)
    if (!valid.ok) return valid
    const scopeError = rowSelectionScopeError(valid.value, state.sourceGeneration, state.queryRevision)
    if (scopeError !== null) return fail('transition-rejection', scopeError, 'Row selection does not match the active source and query.')
    const next = sameRowSelection(state.rowSelection, valid.value) ? state : Object.freeze({ ...state, rowSelection: valid.value })
    return ok(Object.freeze({ state: next, commands: Object.freeze([]) }))
  }
  if (event.type === 'toggle-row-selection') {
    const selection = toggleExplicitRowSelection(state.rowSelection, event.rowID, model.limits)
    return selection.ok ? ok(Object.freeze({ state: Object.freeze({ ...state, rowSelection: selection.value }), commands: Object.freeze([]) })) : selection
  }
  if (event.type === 'set-row-selection-range') {
    const view = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
    const visible = view === null ? null : visibleRowIndexOf(view)
    const selection = setIndexedVisibleRowSelectionRange(
      state.rowSelection,
      view?.rows ?? [],
      visible?.indexes ?? new Map(),
      event.anchorRowID,
      event.rowID,
      event.selected,
      model.limits,
    )
    return selection.ok ? ok(Object.freeze({ state: Object.freeze({ ...state, rowSelection: selection.value }), commands: Object.freeze([]) })) : selection
  }
  if (event.type === 'select-all-matching') {
    const selection = selectAllMatchingRows(state.sourceGeneration, state.queryRevision, model.limits)
    return selection.ok ? ok(Object.freeze({ state: Object.freeze({ ...state, rowSelection: selection.value }), commands: Object.freeze([]) })) : selection
  }
  if (event.type === 'set-column-state') {
    const schema = activeColumnSchema(model, state)
    const columnState = canonicalizeTabularColumnState(event.columnState, schema.columns, schema.headers)
    if (!columnState.ok) return columnState
    const changed = !sameColumnProjection(state.columnState, columnState.value)
    const projectionGeneration = changed
      ? nextRevision(state.projectionGeneration)
      : ok(state.projectionGeneration)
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
  if (event.type === 'set-access') {
    const accessState = canonicalizeTabularAccessState(event.accessState)
    return accessState.ok ? requestAfter(Object.freeze({ ...state, accessState: accessState.value })) : accessState
  }
  if (event.type === 'set-query') return changeQuery(model, state, ok(event.query))
  if (event.type === 'toggle-column-sort') {
    const column = activeColumnSchema(model, state).columns.find((candidate) => candidate.id === event.columnID)
    if (column === undefined) {
      return fail('transition-rejection', 'invalid-query-descriptor', 'Sort column must exist in the Tabular model.', { columnID: event.columnID })
    }
    const sort = toggleColumnSort(state.query.sort, column, { mode: event.mode, limit: model.sortRuleLimit })
    return sort.ok ? changeQuery(model, state, applyTabularQueryEvent(state.query, { type: 'set-sort', sort: sort.value }, model.limits)) : sort
  }
  if (QUERY_EVENT_REASONS.has(event.type)) {
    return changeQuery(model, state, applyTabularQueryEvent(state.query, event as DataTableQueryEvent, model.limits))
  }
  if (event.type === 'set-expansion') {
    const expansion = canonicalizeTabularExpansion(event.expansion, model.limits)
    if (!expansion.ok) return expansion
    const expansionRevision = nextRevision(state.expansionRevision)
    return expansionRevision.ok
      ? requestAfter(Object.freeze({ ...state, expansion: expansion.value, expansionRevision: expansionRevision.value }))
      : expansionRevision
  }
  if (event.type === 'replace-source') {
    const sourceGeneration = nextRevision(state.sourceGeneration)
    if (!sourceGeneration.ok) return sourceGeneration
    return requestAfter(Object.freeze({
      ...state,
      sourceGeneration: sourceGeneration.value,
      rowSelection: reconcileRowSelectionBinding(state.rowSelection, sourceGeneration.value, state.queryRevision, true),
      expansion: Object.freeze([]),
      expansionRevision: 0,
      acceptedViewState: Object.freeze({ kind: 'none' }),
      announcedLoad: null,
    }))
  }
  if (event.type === 'reset') {
    const initial = tryCreateTabularState(model)
    return initial.ok ? requestAfter(initial.value) : initial
  }
  if (event.type === 'request-view') return requestAfter(state)
  return fail('transition-rejection', 'invalid-data-table-event', 'DataTable event type is not recognized.')
}

const QUERY_EVENT_REASONS: ReadonlyMap<string, TabularQueryChangeReason> = new Map([
  ['set-sort', 'sort'],
  ['toggle-column-sort', 'sort'],
  ['set-filters', 'filter'],
  ['set-filter', 'filter'],
  ['remove-filter', 'filter'],
  ['clear-filters', 'filter'],
  ['set-groups', 'group'],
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
  if (sameTabularQuery(state.query, query.value)) return ok(Object.freeze({ state, commands: Object.freeze([]) }))
  const queryRevision = nextRevision(state.queryRevision)
  if (!queryRevision.ok) return queryRevision
  return requestAfter(Object.freeze({
    ...state,
    query: query.value,
    queryRevision: queryRevision.value,
    rowSelection: reconcileRowSelectionBinding(state.rowSelection, state.sourceGeneration, queryRevision.value, false),
    accessState: model.controlled.query ? state.accessState : resetAccessForQuery(state.accessState),
  }))
}

function activeColumnSchema(model: TabularModel, state: TabularState): Pick<TabularModel, 'columns' | 'headers'> {
  return state.acceptedViewState.kind === 'none'
    ? model
    : state.acceptedViewState.view.columnSchema
}

function requestAfter(state: TabularState): TabularResult<{ readonly state: TabularState; readonly commands: readonly DataTableCommand[] }> {
  const requested = issueDataTableRequest(state)
  return requested.ok ? ok(Object.freeze({ state: requested.value.state, commands: requested.value.commands })) : requested
}

function synchronizeAccess(state: TabularAccessState, view: { readonly visibleRowCount: { readonly kind: string; readonly value?: number } }): TabularResult<TabularAccessState> {
  if (state.kind === 'window') return ok(state)
  if (view.visibleRowCount.kind !== 'known' || view.visibleRowCount.value === undefined) return fail('transition-rejection', 'response-envelope-mismatch', 'Page view requires a known visible count.')
  const model = createPaginationModel({ total: view.visibleRowCount.value, itemsPerPage: state.itemsPerPage })
  const pagination = tryCreatePaginationState(model, state.page, state.itemsPerPage)
  return pagination.ok
    ? ok(Object.freeze({ ...state, visibleRowCount: view.visibleRowCount.value, pagination: pagination.value }))
    : fail('transition-rejection', 'response-envelope-mismatch', pagination.error.message, pagination.error.details)
}

function sameProjection(
  state: TabularState,
  view: { readonly rows: readonly TabularRow[] },
  columns: TabularColumnState,
): boolean {
  const currentView = state.acceptedViewState.kind === 'none' ? null : state.acceptedViewState.view
  const previousRows = currentView?.rows ?? []
  return previousRows.length === view.rows.length
    && previousRows.every((row, index) => {
      const next = view.rows[index]
      return row.id === next?.id
        && (row.kind === 'group' && row.contextOnly === true)
          === (next?.kind === 'group' && next.contextOnly === true)
    })
    && sameColumnProjection(state.columnState, columns)
}

function sameColumnProjection(left: TabularColumnState, right: TabularColumnState): boolean {
  return sameIDs(left.order, right.order)
    && sameIDs(left.hidden, right.hidden)
    && sameIDs(left.pinnedStart, right.pinnedStart)
    && sameIDs(left.pinnedEnd, right.pinnedEnd)
}

function sameIDs(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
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
