import { canonicalizeTabularAccessState } from '../model/access.js'
import { canonicalizeTabularColumnState, projectTabularColumnPartitions, type TabularColumnPartitions } from '../model/columns.js'
import { canonicalizeTabularExpansion } from '../model/expansion.js'
import { fail, nextRevision, ok } from '../foundation.js'
import { canonicalizeRowSelection, reconcileRowSelectionBinding, rowSelectionScopeError, sameRowSelection } from '../model/selection.js'
import { canonicalizeTabularStateQuery, getTabularLoadStatus } from '../model/model.js'
import { sameTabularQuery } from '../source/query.js'
import type {
  TabularAccessState,
  TabularCommand,
  TabularColumnDefinition,
  TabularControlledValues,
  TabularCount,
  TabularGroupID,
  TabularModel,
  TabularResult,
  TabularRow,
  TabularRowSelection,
  TabularSort,
  TabularState,
} from '../tabular.contracts.js'

const models = new WeakMap<object, TabularModel>()
const EMPTY_PROJECTED_ROWS = Object.freeze([]) as readonly TabularRow[]

export function retainDataTableModel(controller: object, model: TabularModel): void {
  models.set(controller, model)
}

export function dataTableModelOf(controller: object): TabularModel {
  const model = models.get(controller)
  if (model === undefined) throw new Error('DataTable controller model is unavailable.')
  return model
}

/**
 * Sort cycle: first direction, opposite, then cleared (or back to first when the column is not
 * removable). Replace leaves only this column; append advances it in place or adds it last,
 * evicting the lowest-priority rules beyond the limit.
 */
export function toggleColumnSort(
  sort: readonly TabularSort[],
  column: TabularColumnDefinition,
  details: { readonly mode: 'replace' | 'append'; readonly limit: number },
): TabularResult<readonly TabularSort[]> {
  if (details.mode !== 'replace' && details.mode !== 'append') {
    return fail('transition-rejection', 'invalid-query-event', 'Sort toggle mode must be replace or append.')
  }
  const first = column.sortFirstDirection ?? 'ascending'
  const index = sort.findIndex((rule) => rule.columnID === column.id)
  const previous = sort[index]
  const direction = previous === undefined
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

export function prepareControlledDataTableState(
  model: TabularModel,
  current: TabularState,
  values: TabularControlledValues,
): TabularResult<{ readonly state: TabularState; readonly commands: readonly TabularCommand[] }> {
  for (const key of ['query', 'rowSelection', 'columnState', 'accessState', 'expansion'] as const) {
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
      const queryRevision = nextRevision(next.queryRevision)
      if (!queryRevision.ok) return queryRevision
      next = Object.freeze({
        ...next,
        query: query.value,
        queryRevision: queryRevision.value,
        rowSelection: reconcileRowSelectionBinding(next.rowSelection, next.sourceGeneration, queryRevision.value, false),
        ...(!model.controlled.accessState ? { accessState: resetAccessForQuery(next.accessState) } : {}),
      })
      requestNeeded = true
    }
  }
  if (values.rowSelection !== undefined) {
    const selection = canonicalizeRowSelection(values.rowSelection, model.limits)
    if (!selection.ok) return selection
    if (rowSelectionScopeError(selection.value, next.sourceGeneration, next.queryRevision) === null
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
    const accessState = canonicalizeTabularAccessState(values.accessState)
    if (!accessState.ok) return accessState
    next = Object.freeze({ ...next, accessState: accessState.value })
    requestNeeded = true
  }
  if (values.expansion !== undefined && values.expansion !== current.expansion) {
    const expansion = canonicalizeTabularExpansion(values.expansion, model.limits)
    if (!expansion.ok) return expansion
    const expansionRevision = nextRevision(next.expansionRevision)
    if (!expansionRevision.ok) return expansionRevision
    next = Object.freeze({ ...next, expansion: expansion.value, expansionRevision: expansionRevision.value })
    requestNeeded = true
  }
  return requestNeeded ? issueDataTableRequest(next) : ok(Object.freeze({ state: next, commands: Object.freeze([]) }))
}

export interface DataTableStateProjection {
  readonly generation: number
  readonly rows: readonly TabularRow[]
  readonly columns: TabularColumnPartitions
  readonly rowSelection: TabularRowSelection
  readonly expansion: readonly TabularGroupID[]
}

export function projectDataTableState(state: TabularState): DataTableStateProjection {
  return Object.freeze({
    generation: state.projectionGeneration,
    rows: state.acceptedViewState.kind === 'none' ? EMPTY_PROJECTED_ROWS : state.acceptedViewState.view.rows,
    columns: projectTabularColumnPartitions(state.columnState),
    rowSelection: state.rowSelection,
    expansion: state.expansion,
  })
}

function sameIDs(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

export function issueDataTableRequest(state: TabularState): TabularResult<{ readonly state: TabularState; readonly commands: readonly TabularCommand[] }> {
  const requestRevision = nextRevision(state.requestRevision)
  if (!requestRevision.ok) return requestRevision
  const request = Object.freeze({
    protocolVersion: 1 as const,
    requestID: requestRevision.value,
    sourceGeneration: state.sourceGeneration,
    queryRevision: state.queryRevision,
    expansionRevision: state.expansionRevision,
    query: state.query,
    expansion: state.expansion,
    access: state.accessState.kind === 'page'
      ? Object.freeze({ kind: 'page' as const, page: state.accessState.page, itemsPerPage: state.accessState.itemsPerPage })
      : Object.freeze({ kind: 'window' as const, start: state.accessState.window.start, count: state.accessState.window.size }),
    columnSchemaRevision: state.columnSchemaRevision,
  })
  const next = Object.freeze({
    ...state,
    requestRevision: request.requestID,
    requestState: Object.freeze({ kind: 'pending' as const, pendingRequest: request }),
    acceptedViewState: state.acceptedViewState.kind === 'current'
      ? Object.freeze({ kind: 'stale' as const, view: state.acceptedViewState.view })
      : state.acceptedViewState,
  })
  return ok(Object.freeze({ state: next, commands: Object.freeze([{ type: 'request-view' as const, request }]) }))
}
