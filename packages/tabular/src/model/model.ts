import { unwrap } from '@sectile/core/result'
import { fail, ok, sameQueryValue, validateID } from '../foundation.js'
import { canonicalizeTabularAccessState, EMPTY_PAGE_CURSORS } from './access.js'
import { canonicalizeTabularColumnState } from './columns.js'
export {
  canMoveTabularColumn,
  clampTabularColumnSize,
  getTabularHeaderRowCount,
  getTabularPinOffsets,
  moveTabularColumn,
  pinTabularColumn,
  projectTabularHeaders,
  resolveTabularColumnExtents,
  resolveTabularPinnedExtents,
  setTabularColumnVisibility,
  TABULAR_MIN_COLUMN_SIZE,
  TABULAR_PINNED_COLUMN_SIZE,
} from './columns.js'
export { getTabularPageNavigation, type TabularPageNavigation } from './access.js'
export { getTabularRowOffset, getTabularRowTotal, projectTabularDetails, projectTabularRows } from './window.js'
export { getTabularCellSpan, isTabularCellCovered, projectTabularSpans, TABULAR_SPAN_DIAGNOSTIC_LIMIT } from './spans.js'
export { getTabularCellDisplayState, getTabularCellStatus, getTabularGroupStatuses } from './display-status.js'
export { getTabularCellCommit, overlayCommittedRows } from './commits.js'
export { getTabularCellValue } from './cell-values.js'
import { EMPTY_CELL_STATUSES } from './display-status.js'
import { EMPTY_COMMITS } from './commits.js'
import { canonicalizeTabularExpansion } from './expansion.js'
import { canonicalizeRowSelection, checkSelectionMode, createSelectionRules } from './selection.js'
import { tryCreateTabularQuery } from '../source/query.js'
import type {
  TabularAccessState,
  TabularCellAddress,
  TabularCellRecord,
  TabularCellID,
  TabularColumnCapability,
  TabularColumnDefinition,
  TabularColumnState,
  TabularControlledOwnership,
  TabularControlledValues,
  TabularEvent,
  TabularFilter,
  TabularGroupID,
  TabularHeaderNode,
  TabularLimits,
  TabularLoadStatus,
  TabularModel,
  TabularOptions,
  TabularQuery,
  TabularResult,
  TabularColumnSpanDefinition,
  TabularRowID,
  TabularRowSelection,
  TabularRowSpanDefinition,
  TabularSnapshot,
  TabularSpanPolicies,
  TabularState,
  TabularUpdate,
} from '../tabular.contracts.js'

const DEFAULT_TABULAR_LIMITS: TabularLimits = Object.freeze({
  maxIDCodeUnits: 1_024,
  maxRows: 100_000,
  maxColumns: 10_000,
  maxProjectedCells: 1_000_000,
  maxGroupDepth: 1_024,
  maxSortRules: 64,
  maxFilterRules: 256,
  maxGroupDescriptors: 64,
  maxAggregateDescriptors: 256,
  maxPivotDescriptors: 64,
  maxPivotColumns: 10_000,
  maxSelectionIDs: 100_000,
  maxScanRecords: 1_000_000,
  maxQueryValueDepth: 32,
  maxQueryValueCodeUnits: 1_048_576,
  maxQueryValueNodes: 100_000,
  maxRetainedCursors: 64,
  maxRetainedWindowRows: 100_000,
  maxCellStatuses: 1_024,
  maxCellSpan: 64,
  maxCommitCells: 1_000_000,
  maxRangeCells: 1_000_000,
})

const DEFAULT_WINDOW_BLOCK_SIZE = 100

const EMPTY_QUERY: TabularQuery = Object.freeze({
  sort: Object.freeze([]),
  filters: Object.freeze([]),
  groups: Object.freeze([]),
  aggregates: Object.freeze([]),
  pivots: Object.freeze([]),
})

const CONTROLLED_KEYS = Object.freeze([
  'query', 'rowSelection', 'columnState', 'accessState', 'expansion', 'detailExpansion',
] as const)

export function createTabularModel(options: TabularOptions): TabularModel {
  return unwrap(tryCreateTabularModel(options))
}

export function tryCreateTabularModel(options: TabularOptions): TabularResult<TabularModel> {
  if (options === null || typeof options !== 'object') {
    return fail('construction', 'invalid-column-definition', 'Tabular columns must be an array.')
  }
  let inputColumns: readonly TabularColumnDefinition[]
  try {
    inputColumns = options.columns
  } catch {
    return fail('construction', 'invalid-column-definition', 'Tabular columns must be readable.')
  }
  if (!Array.isArray(inputColumns)) {
    return fail('construction', 'invalid-column-definition', 'Tabular columns must be an array.')
  }
  const limitsResult = normalizeLimits(options.limits)
  if (!limitsResult.ok) return limitsResult
  const limits = limitsResult.value
  if (inputColumns.length > limits.maxColumns) {
    return fail('resource-rejection', 'column-ceiling-exceeded', 'Column count exceeds the configured ceiling.', {
      actual: inputColumns.length,
      ceiling: limits.maxColumns,
    })
  }
  const columnsResult = normalizeColumns(inputColumns, limits)
  if (!columnsResult.ok) return columnsResult
  const headersResult = normalizeHeaders(options.headers ?? [], columnsResult.value, limits)
  if (!headersResult.ok) return headersResult
  const controlledResult = normalizeControlled(options.controlled, options.initialValues)
  if (!controlledResult.ok) return controlledResult
  const sortRuleLimit = options.sortRuleLimit ?? limits.maxSortRules
  if (!Number.isSafeInteger(sortRuleLimit) || sortRuleLimit < 1 || sortRuleLimit > limits.maxSortRules) {
    return fail('construction', 'invalid-limit', 'sortRuleLimit must be a positive integer within the sort rule ceiling.', {
      value: sortRuleLimit,
      ceiling: limits.maxSortRules,
    })
  }
  const windowBlockSize = options.windowBlockSize ?? Math.min(DEFAULT_WINDOW_BLOCK_SIZE, limits.maxRetainedWindowRows)
  if (!Number.isSafeInteger(windowBlockSize) || windowBlockSize < 1 || windowBlockSize > limits.maxRetainedWindowRows) {
    return fail('construction', 'invalid-limit', 'windowBlockSize must be a positive integer within the retained window row ceiling.', {
      value: windowBlockSize,
      ceiling: limits.maxRetainedWindowRows,
    })
  }
  const spanPolicies = normalizeSpanPolicies(options.spanPolicies)
  if (!spanPolicies.ok) return spanPolicies
  const selection = createSelectionRules(options.selectionMode, options.isRowSelectable)
  if (!selection.ok) return selection
  const preliminary: TabularModel = Object.freeze({
    columns: columnsResult.value,
    headers: headersResult.value,
    limits,
    sortRuleLimit,
    windowBlockSize,
    spanPolicies: spanPolicies.value,
    selection: selection.value,
    controlled: controlledResult.value,
    initialValues: Object.freeze({ ...(options.initialValues ?? {}) }),
  })
  const initialState = tryCreateTabularState(preliminary, options.initialValues)
  if (!initialState.ok) return initialState
  return ok(Object.freeze({
    ...preliminary,
    initialValues: Object.freeze({
      query: initialState.value.query,
      rowSelection: initialState.value.rowSelection,
      columnState: initialState.value.columnState,
      accessState: initialState.value.accessState,
      expansion: initialState.value.expansion,
      detailExpansion: initialState.value.detailExpansion,
    }),
  }))
}

/** The slices that hold a value. A key written as undefined leaves the default in place. */
function givenSlices(values: TabularControlledValues | undefined): TabularControlledValues {
  const given: Record<string, unknown> = {}
  for (const key of CONTROLLED_KEYS) if (values?.[key] !== undefined) given[key] = values[key]
  return given
}

export function tryCreateTabularState(
  model: TabularModel,
  values?: TabularControlledValues,
): TabularResult<TabularState> {
  const suppliedValues = { ...givenSlices(model.initialValues), ...givenSlices(values) }
  const columnOrder = model.columns.map((column) => column.id)
  const defaults: TabularControlledValues = {
    query: EMPTY_QUERY,
    rowSelection: Object.freeze({ kind: 'explicit-rows', rowIDs: Object.freeze([]) }),
    columnState: Object.freeze({
      order: Object.freeze(columnOrder),
      hidden: Object.freeze(model.columns.filter((column) => column.initialVisible === false).map((column) => column.id)),
      pinnedStart: Object.freeze(model.columns.filter((column) => column.initialPin === 'start').map((column) => column.id)),
      pinnedEnd: Object.freeze(model.columns.filter((column) => column.initialPin === 'end').map((column) => column.id)),
    }),
    accessState: Object.freeze({
      kind: 'page',
      page: 1,
      itemsPerPage: 25,
      visibleRowCount: null,
      pagination: null,
    }),
    expansion: Object.freeze([]),
    detailExpansion: Object.freeze([]),
  }
  const merged: TabularControlledValues = { ...defaults, ...suppliedValues }
  for (const key of CONTROLLED_KEYS) {
    if (model.controlled[key] && suppliedValues[key] === undefined) {
      return fail('construction', 'controlled-value-required', `Controlled ${key} requires an initial value.`, { key })
    }
  }
  const reconciled = validateSlices(model, merged)
  if (!reconciled.ok) return reconciled
  return ok(Object.freeze({
    ...reconciled.value,
    rowSelectionRevision: 0,
    selectionAnchor: null,
    groupSelection: EMPTY_GROUP_SELECTION,
    queryRevision: 0,
    matchRevision: 0,
    expansionRevision: 0,
    sourceGeneration: 0,
    requestRevision: 0,
    columnSchemaRevision: 0,
    projectionGeneration: 0,
    requestState: Object.freeze({ kind: 'idle', pendingRequest: null }),
    acceptedViewState: Object.freeze({ kind: 'none' }),
    pageCursors: EMPTY_PAGE_CURSORS,
    announcedLoad: null,
    cellStatuses: EMPTY_CELL_STATUSES,
    commits: EMPTY_COMMITS,
    commitCellCount: 0,
    commitRevision: 0,
  }))
}
const EMPTY_GROUP_SELECTION = Object.freeze({ membershipRevision: null, requestRevision: 0, pending: null, error: null })

/** A search filter whose text is blank filters nothing, so it does not explain an empty view. */
function isBlankSearch(filter: TabularFilter): boolean {
  if (filter.scope !== 'global' || filter.predicate !== 'search') return false
  const value = filter.value
  const text = typeof value === 'string' ? value : typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as { readonly [key: string]: unknown })['text']
    : undefined
  return typeof text === 'string' && text.trim() === ''
}

/**
 * What the table is showing. Derived from the request state, the accepted view and the enabled
 * filters; nothing is stored. A view without rows is empty because of the filters, or has no data.
 */
export function getTabularLoadStatus(snapshot: Pick<TabularSnapshot, 'state'>): TabularLoadStatus {
  const { requestState, acceptedViewState } = snapshot.state
  const kept = acceptedViewState.kind !== 'none'
  // A pending request over a current view only appends a window block; the rows shown stay valid.
  if (requestState.kind === 'pending' && acceptedViewState.kind !== 'current') return kept ? 'refetching' : 'loading-initial'
  if (requestState.kind === 'failed') return kept ? 'error-refetch' : 'error-initial'
  if (!kept) return 'not-loaded'
  if (acceptedViewState.kind === 'stale') return 'stale'
  const view = acceptedViewState.view
  const empty = view.matchingLeafCount.kind === 'known' ? view.matchingLeafCount.value === 0 : view.rows.length === 0
  if (!empty) return 'ready'
  return snapshot.state.query.filters.some((filter) => filter.enabled !== false && !isBlankSearch(filter))
    ? 'empty-no-matches'
    : 'empty-no-data'
}

export function applyTabularEvent(
  model: TabularModel,
  snapshot: TabularSnapshot,
  expectedRevision: number,
  event: TabularEvent,
): TabularResult<TabularUpdate> {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== snapshot.revision) {
    return fail('transition-rejection', 'stale-revision', 'Expected revision does not match the Tabular snapshot.', {
      expectedRevision,
      currentRevision: snapshot.revision,
    })
  }
  if (snapshot.revision === Number.MAX_SAFE_INTEGER) {
    return fail('resource-rejection', 'revision-ceiling-reached', 'Tabular revision cannot advance further.')
  }
  const next = event.type === 'reset'
    ? tryCreateTabularState(model, controlledSubset(model, snapshot.state))
    : reconcileTabularState(model, snapshot.state, event.values)
  if (!next.ok) return next
  return ok(Object.freeze({
    snapshot: Object.freeze({ revision: snapshot.revision + 1, state: next.value }),
    commands: Object.freeze([]),
  }))
}

export function reconcileTabularState(
  model: TabularModel,
  state: TabularState,
  values: TabularControlledValues,
): TabularResult<TabularState> {
  for (const key of CONTROLLED_KEYS) {
    const provided = values[key] !== undefined
    if (provided !== model.controlled[key]) {
      return fail('transition-rejection', provided ? 'uncontrolled-value-update' : 'controlled-value-required',
        provided
          ? `Uncontrolled ${key} cannot be synchronized externally.`
          : `Controlled ${key} requires its external value.`, { key })
    }
  }
  const query = model.controlled.query ? canonicalizeTabularStateQuery(model, values.query as TabularQuery, state) : ok(state.query)
  if (!query.ok) return query
  const rowSelection = model.controlled.rowSelection
    ? canonicalizeRowSelection(values.rowSelection as TabularRowSelection, model.limits)
    : ok(state.rowSelection)
  if (!rowSelection.ok) return rowSelection
  const heldSelection = checkSelectionMode(model.selection, rowSelection.value)
  if (!heldSelection.ok) return heldSelection
  const schema = state.acceptedViewState.kind === 'none' ? model : state.acceptedViewState.view.columnSchema
  const columnState = model.controlled.columnState
    ? canonicalizeTabularColumnState(values.columnState as TabularColumnState, schema.columns, schema.headers)
    : ok(state.columnState)
  if (!columnState.ok) return columnState
  const accessState = model.controlled.accessState
    ? canonicalizeTabularAccessState(values.accessState as TabularAccessState)
    : ok(state.accessState)
  if (!accessState.ok) return accessState
  const expansion = model.controlled.expansion
    ? canonicalizeTabularExpansion(values.expansion as readonly string[], model.limits)
    : ok(state.expansion)
  if (!expansion.ok) return expansion
  const detailExpansion = model.controlled.detailExpansion
    ? canonicalizeTabularExpansion(values.detailExpansion as readonly string[], model.limits)
    : ok(state.detailExpansion)
  if (!detailExpansion.ok) return detailExpansion
  return ok(Object.freeze({
    ...state,
    query: query.value,
    rowSelection: rowSelection.value,
    columnState: columnState.value,
    accessState: accessState.value,
    expansion: expansion.value,
    detailExpansion: detailExpansion.value,
  }))
}

/**
 * The query, provided its columns exist and allow what it asks of them. A descriptor the state already holds stays
 * valid when an answer or a new source no longer names its column, until the owner of the query removes it.
 */
export function canonicalizeTabularStateQuery(
  model: Pick<TabularModel, 'columns' | 'limits'>,
  input: TabularQuery,
  state?: Pick<TabularState, 'acceptedViewState' | 'query'>,
): TabularResult<TabularQuery> {
  const query = tryCreateTabularQuery(input, model.limits)
  if (!query.ok) return query
  const schema = state?.acceptedViewState
  const columns = new Map((schema === undefined || schema.kind === 'none' ? model.columns : schema.view.columnSchema.columns)
    .map(column => [column.id, column]))
  const slices: readonly (readonly [TabularColumnCapability, keyof TabularQuery])[] = [
    ['sort', 'sort'], ['group', 'groups'], ['aggregate', 'aggregates'], ['pivot', 'pivots'], ['filter', 'filters'],
  ]
  for (const [capability, slice] of slices) {
    for (const descriptor of query.value[slice] as readonly { readonly id: string; readonly columnID?: string; readonly scope?: string }[]) {
      if (descriptor.scope !== undefined && descriptor.scope !== 'column') continue
      const column = columns.get(descriptor.columnID as string)
      if (column?.capabilities?.includes(capability) !== true
        && state?.query[slice].some(held => sameQueryValue(held, descriptor)) === true) continue
      if (column === undefined) {
        return fail('construction', 'invalid-query-descriptor', 'Query descriptor column must exist in the Tabular model.', {
          id: descriptor.id,
          columnID: descriptor.columnID,
        })
      }
      // Absent capabilities mean none: a source must state what it can execute.
      if (column.capabilities?.includes(capability) !== true) {
        return fail('construction', 'missing-column-capability', 'Query descriptor column does not declare the required capability.', {
          id: descriptor.id,
          columnID: column.id,
          capability,
        })
      }
    }
  }
  return query
}

const ENTRY_KEY = /^(?:row|detail|gap):/

/**
 * The key of a row or group among the entries of a projection, where a detail is `detail:${parentRowID}` and an
 * unloaded range starts with `gap:`. It is the ID itself, except that an ID which starts like the key of an entry is
 * written as `row:${rowID}`, so that no row has the key of a detail or a gap.
 */
export function getTabularRowKey(rowID: TabularRowID | TabularGroupID): string {
  return ENTRY_KEY.test(rowID) ? `row:${rowID}` : rowID
}

export function encodeTabularCellID(
  address: TabularCellAddress,
  limits: Pick<TabularLimits, 'maxIDCodeUnits'> = DEFAULT_TABULAR_LIMITS,
): TabularCellID {
  return unwrap(tryEncodeTabularCellID(address, limits))
}

function tryEncodeTabularCellID(
  address: TabularCellAddress,
  limits: Pick<TabularLimits, 'maxIDCodeUnits'> = DEFAULT_TABULAR_LIMITS,
): TabularResult<TabularCellID> {
  const rowError = validateID(address?.rowID, 'rowID', limits)
  if (rowError !== null) return { ok: false, error: rowError }
  const columnError = validateID(address?.columnID, 'columnID', limits)
  if (columnError !== null) return { ok: false, error: columnError }
  return ok(`c1:${address.rowID.length}:${address.rowID}${address.columnID.length}:${address.columnID}`)
}

export function tryDecodeTabularCellID(
  cellID: TabularCellID,
  limits: Pick<TabularLimits, 'maxIDCodeUnits'> = DEFAULT_TABULAR_LIMITS,
): TabularResult<TabularCellAddress> {
  if (typeof cellID !== 'string' || !cellID.startsWith('c1:')) {
    return fail('construction', 'invalid-cell-codec', 'Cell ID has an unsupported codec version.')
  }
  const maxIDCodeUnits = limits.maxIDCodeUnits
  if (Number.isSafeInteger(maxIDCodeUnits) && maxIDCodeUnits > 0) {
    const payloadCodeUnits = cellID.length - 5 - (String(maxIDCodeUnits).length * 2)
    if (payloadCodeUnits > 0 && Math.ceil(payloadCodeUnits / 2) > maxIDCodeUnits) {
      return fail('construction', 'invalid-cell-codec', 'Cell ID exceeds the configured codec length.')
    }
  }
  const first = parseLength(cellID, 3)
  if (first === null) return fail('construction', 'invalid-cell-codec', 'Cell ID row length is malformed.')
  const rowStart = first.end
  const rowEnd = rowStart + first.length
  if (rowEnd > cellID.length) return fail('construction', 'invalid-cell-codec', 'Cell ID row length exceeds its payload.')
  const second = parseLength(cellID, rowEnd)
  if (second === null) return fail('construction', 'invalid-cell-codec', 'Cell ID column length is malformed.')
  const columnStart = second.end
  const columnEnd = columnStart + second.length
  if (columnEnd !== cellID.length) return fail('construction', 'invalid-cell-codec', 'Cell ID contains trailing or missing data.')
  const rowID = cellID.slice(rowStart, rowEnd)
  const columnID = cellID.slice(columnStart, columnEnd)
  const rowError = validateID(rowID, 'rowID', limits)
  if (rowError !== null) return { ok: false, error: rowError }
  const columnError = validateID(columnID, 'columnID', limits)
  if (columnError !== null) return { ok: false, error: columnError }
  return ok(Object.freeze({ rowID, columnID }))
}

/** The limits a partial override resolves to, validated; the controller and the wire helpers share them. */
export function tryResolveTabularLimits(input: Partial<TabularLimits> | undefined): TabularResult<TabularLimits> {
  return normalizeLimits(input)
}

function normalizeLimits(input: Partial<TabularLimits> | undefined): TabularResult<TabularLimits> {
  let result: TabularLimits
  try {
    result = { ...DEFAULT_TABULAR_LIMITS, ...Object.fromEntries(Object.entries(input ?? {}).filter(([, value]) => value !== undefined)) }
    // Without its own ceiling, the retained window follows the row ceiling.
    if (input?.maxRetainedWindowRows === undefined) result = { ...result, maxRetainedWindowRows: result.maxRows }
    // A commit is rejected for the same reason a projection is: more cells than the table is allowed to hold.
    if (input?.maxCommitCells === undefined) result = { ...result, maxCommitCells: result.maxProjectedCells }
    // A range is read and pasted whole, so it follows the projection ceiling unless it states its own.
    if (input?.maxRangeCells === undefined) result = { ...result, maxRangeCells: result.maxProjectedCells }
  } catch {
    return fail('construction', 'invalid-limit', 'Tabular limits must be readable.')
  }
  for (const [key, value] of Object.entries(result)) {
    if (!Number.isSafeInteger(value) || value <= 0) {
      return fail('construction', 'invalid-limit', 'Every Tabular limit must be a positive safe integer.', { key, value })
    }
  }
  // Paging forward needs the current page's cursor and the next one's, so a single entry would stall at page 2.
  if (result.maxRetainedCursors < MIN_RETAINED_CURSORS) {
    return fail('construction', 'invalid-limit', `limits.maxRetainedCursors must be at least ${MIN_RETAINED_CURSORS}.`, { key: 'maxRetainedCursors', value: result.maxRetainedCursors })
  }
  return ok(Object.freeze(result))
}
const MIN_RETAINED_CURSORS = 2

function normalizeColumns(
  columns: readonly TabularColumnDefinition[],
  limits: TabularLimits,
): TabularResult<readonly TabularColumnDefinition[]> {
  const ids = new Set<string>()
  const fallbackHeaderIDs = new Set<string>()
  const result: TabularColumnDefinition[] = []
  for (const column of columns) {
    if (column === null || typeof column !== 'object') {
      return fail('construction', 'invalid-column-definition', 'Every column must be an object.')
    }
    try {
      const id = column.id
      const label = column.label
      const inputCapabilities = column.capabilities
      const initialVisible = column.initialVisible
      const initialPin = column.initialPin
      const headerNodeID = column.headerNodeID
      const sortFirstDirection = column.sortFirstDirection
      const sortRemovable = column.sortRemovable
      const sortComparator = column.sortComparator
      const groupPolicy = column.groupPolicy
      const commit = column.commit
      const { size, minSize, maxSize, grow, autoSize, rowSpan, colSpan } = column
      const idError = validateID(id, 'columnID', limits)
      if (idError !== null) return { ok: false, error: idError }
      if (ids.has(id)) return fail('construction', 'duplicate-identity', 'Column identities must be unique.', { id })
      ids.add(id)
      const fallbackHeaderID = headerNodeID ?? id
      const fallbackIDError = validateID(fallbackHeaderID, 'headerNodeID', limits)
      if (fallbackIDError !== null) return { ok: false, error: fallbackIDError }
      if (fallbackHeaderIDs.has(fallbackHeaderID)) {
        return fail('construction', 'duplicate-identity', 'Fallback header identities must be unique.', { id: fallbackHeaderID })
      }
      fallbackHeaderIDs.add(fallbackHeaderID)
      if (label !== undefined && typeof label !== 'string') {
        return fail('construction', 'invalid-column-definition', 'Column label must be a string.', { id })
      }
      const capabilities = inputCapabilities ?? []
      const validCapabilities = new Set(['sort', 'filter', 'group', 'aggregate', 'pivot', 'edit'])
      if (!Array.isArray(capabilities) || capabilities.some((value) => !validCapabilities.has(value))) {
        return fail('construction', 'invalid-column-definition', 'Column capabilities are invalid.', { id })
      }
      if (new Set(capabilities).size !== capabilities.length) {
        return fail('construction', 'duplicate-identity', 'Column capabilities must be unique.', { id })
      }
      if (initialVisible !== undefined && typeof initialVisible !== 'boolean') {
        return fail('construction', 'invalid-column-definition', 'initialVisible must be boolean.', { id })
      }
      if (initialPin !== undefined && !['start', 'center', 'end'].includes(initialPin)) {
        return fail('construction', 'invalid-column-definition', 'initialPin must be a logical pin region.', { id })
      }
      if (sortFirstDirection !== undefined && sortFirstDirection !== 'ascending' && sortFirstDirection !== 'descending') {
        return fail('construction', 'invalid-column-definition', 'sortFirstDirection must be ascending or descending.', { id })
      }
      if (sortRemovable !== undefined && typeof sortRemovable !== 'boolean') {
        return fail('construction', 'invalid-column-definition', 'sortRemovable must be boolean.', { id })
      }
      if (sortComparator !== undefined) {
        const comparatorError = validateID(sortComparator, 'sortComparator', limits)
        if (comparatorError !== null) return { ok: false, error: comparatorError }
      }
      if (groupPolicy !== undefined) {
        const groupPolicyError = validateID(groupPolicy, 'groupPolicy', limits)
        if (groupPolicyError !== null) return { ok: false, error: groupPolicyError }
      }
      if (commit !== undefined && commit !== 'pessimistic' && commit !== 'optimistic') {
        return fail('construction', 'invalid-column-definition', 'commit must be pessimistic or optimistic.', { id })
      }
      for (const [name, value, floor] of [['size', size, 1], ['minSize', minSize, 0], ['maxSize', maxSize, 1], ['grow', grow, 0]] as const) {
        if (value !== undefined && !(typeof value === 'number' && Number.isFinite(value) && value >= floor)) {
          return fail('construction', 'invalid-column-definition', `${name} must be a finite number of at least ${floor}.`, { id })
        }
      }
      if (minSize !== undefined && maxSize !== undefined && minSize > maxSize) {
        return fail('construction', 'invalid-column-definition', 'minSize cannot exceed maxSize.', { id })
      }
      if (autoSize !== undefined && typeof autoSize !== 'boolean') {
        return fail('construction', 'invalid-column-definition', 'autoSize must be boolean.', { id })
      }
      let rowSpanDefinition: TabularRowSpanDefinition | undefined
      if (rowSpan !== undefined) {
        const equality = rowSpan !== null && typeof rowSpan === 'object' ? rowSpan.equality : undefined
        if (rowSpan === null || typeof rowSpan !== 'object' || rowSpan.kind !== 'equal-adjacent') {
          return fail('construction', 'invalid-column-definition', 'rowSpan must be an equal-adjacent definition.', { id })
        }
        if (equality !== undefined) {
          const equalityError = validateID(equality, 'rowSpan.equality', limits)
          if (equalityError !== null) return { ok: false, error: equalityError }
        }
        rowSpanDefinition = Object.freeze({ kind: 'equal-adjacent' as const, ...(equality === undefined ? {} : { equality }) })
      }
      let colSpanDefinition: TabularColumnSpanDefinition | undefined
      if (colSpan !== undefined) {
        if (colSpan === null || typeof colSpan !== 'object' || colSpan.kind !== 'policy') {
          return fail('construction', 'invalid-column-definition', 'colSpan must name a span policy.', { id })
        }
        const policy = colSpan.policy
        const policyError = validateID(policy, 'colSpan.policy', limits)
        if (policyError !== null) return { ok: false, error: policyError }
        colSpanDefinition = Object.freeze({ kind: 'policy' as const, policy })
      }
      result.push(Object.freeze({
        id,
        ...(label === undefined ? {} : { label }),
        capabilities: Object.freeze([...capabilities]),
        ...(initialVisible === undefined ? {} : { initialVisible }),
        ...(initialPin === undefined ? {} : { initialPin }),
        ...(headerNodeID === undefined ? {} : { headerNodeID }),
        ...(sortFirstDirection === undefined ? {} : { sortFirstDirection }),
        ...(sortRemovable === undefined ? {} : { sortRemovable }),
        ...(sortComparator === undefined ? {} : { sortComparator }),
        ...(groupPolicy === undefined ? {} : { groupPolicy }),
        ...(commit === undefined ? {} : { commit }),
        ...(size === undefined ? {} : { size }),
        ...(minSize === undefined ? {} : { minSize }),
        ...(maxSize === undefined ? {} : { maxSize }),
        ...(grow === undefined ? {} : { grow }),
        ...(autoSize === undefined ? {} : { autoSize }),
        ...(rowSpanDefinition === undefined ? {} : { rowSpan: rowSpanDefinition }),
        ...(colSpanDefinition === undefined ? {} : { colSpan: colSpanDefinition }),
      }))
    } catch {
      return fail('construction', 'invalid-column-definition', 'Column properties must be readable.')
    }
  }
  return ok(Object.freeze(result))
}

const NO_SPAN_POLICIES: TabularSpanPolicies = Object.freeze({})

/**
 * Registered span policies must be functions. A column schema comes from the source and names policies
 * the host registers, so a name with no policy is not a construction error: the projection reports it
 * as an `unknown-span-policy` diagnostic and leaves the column unmerged.
 */
function normalizeSpanPolicies(input: TabularSpanPolicies | undefined): TabularResult<TabularSpanPolicies> {
  let equality: TabularSpanPolicies['equality']
  let colSpan: TabularSpanPolicies['colSpan']
  try {
    if (input !== undefined && (input === null || typeof input !== 'object')) {
      return fail('construction', 'invalid-span-policy', 'spanPolicies must be an object.')
    }
    equality = input?.equality
    colSpan = input?.colSpan
    for (const [name, table] of [['equality', equality], ['colSpan', colSpan]] as const) {
      if (table === undefined) continue
      if (table === null || typeof table !== 'object') {
        return fail('construction', 'invalid-span-policy', `spanPolicies.${name} must be a record of functions.`)
      }
      for (const key of Object.keys(table)) {
        if (typeof table[key] !== 'function') return fail('construction', 'invalid-span-policy', `spanPolicies.${name}.${key} must be a function.`, { key })
      }
    }
  } catch {
    return fail('construction', 'invalid-span-policy', 'spanPolicies must be readable.')
  }
  if (equality === undefined && colSpan === undefined) return ok(NO_SPAN_POLICIES)
  return ok(Object.freeze({
    ...(equality === undefined ? {} : { equality: Object.freeze({ ...equality }) }),
    ...(colSpan === undefined ? {} : { colSpan: Object.freeze({ ...colSpan }) }),
  }))
}

function normalizeHeaders(
  headers: readonly TabularHeaderNode[],
  columns: readonly TabularColumnDefinition[],
  limits: TabularLimits,
): TabularResult<readonly TabularHeaderNode[]> {
  if (!Array.isArray(headers)) return fail('construction', 'invalid-header-node', 'Headers must be an array.')
  const headerIDs = new Set<string>()
  const columnIDs = new Set(columns.map((column) => column.id))
  const leafColumns = new Set<string>()
  const visit = (node: TabularHeaderNode, depth: number): TabularResult<TabularHeaderNode> => {
    if (depth > limits.maxGroupDepth) {
      return fail('resource-rejection', 'group-depth-ceiling-exceeded', 'Header depth exceeds the configured ceiling.')
    }
    if (node === null || typeof node !== 'object' || Array.isArray(node)) {
      return fail('construction', 'invalid-header-node', 'Every header node must be an object.')
    }
    try {
      const id = node.id
      const kind = node.kind
      const label = node.label
      const idError = validateID(id, 'headerNodeID', limits)
      if (idError !== null) return { ok: false, error: idError }
      if (headerIDs.has(id)) return fail('construction', 'duplicate-identity', 'Header identities must be unique.', { id })
      headerIDs.add(id)
      if (kind === 'column') {
        const columnID = node.columnID
        if (!columnIDs.has(columnID) || leafColumns.has(columnID)) {
          return fail('construction', leafColumns.has(columnID) ? 'duplicate-identity' : 'invalid-header-node',
            'Header leaves must reference one existing column exactly once.', { columnID })
        }
        leafColumns.add(columnID)
        return ok(Object.freeze({ kind, id, columnID, ...(label === undefined ? {} : { label }) }))
      }
      const inputChildren = kind === 'group' ? node.children : null
      if (kind !== 'group' || !Array.isArray(inputChildren) || inputChildren.length === 0) {
        return fail('construction', 'invalid-header-node', 'Header groups require at least one child.')
      }
      const children: TabularHeaderNode[] = []
      for (const child of inputChildren) {
        const childResult = visit(child, depth + 1)
        if (!childResult.ok) return childResult
        children.push(childResult.value)
      }
      return ok(Object.freeze({ kind, id, ...(label === undefined ? {} : { label }), children: Object.freeze(children) }))
    } catch {
      return fail('construction', 'invalid-header-node', 'Header properties must be readable.')
    }
  }
  const result: TabularHeaderNode[] = []
  for (const header of headers) {
    const normalized = visit(header, 1)
    if (!normalized.ok) return normalized
    result.push(normalized.value)
  }
  if (headers.length > 0 && leafColumns.size !== columns.length) {
    return fail('construction', 'invalid-header-node', 'Explicit headers must reference every model column exactly once.', {
      expectedLeafCount: columns.length,
      actualLeafCount: leafColumns.size,
    })
  }
  return ok(Object.freeze(result))
}

function normalizeControlled(
  controlled: TabularControlledOwnership | undefined,
  values: TabularControlledValues | undefined,
): TabularResult<Required<TabularControlledOwnership>> {
  const result = {
    query: controlled?.query ?? false,
    rowSelection: controlled?.rowSelection ?? false,
    columnState: controlled?.columnState ?? false,
    accessState: controlled?.accessState ?? false,
    expansion: controlled?.expansion ?? false,
    detailExpansion: controlled?.detailExpansion ?? false,
  }
  for (const key of CONTROLLED_KEYS) {
    if (typeof result[key] !== 'boolean') {
      return fail('construction', 'invalid-controlled-shape', 'Controlled ownership flags must be boolean.', { key })
    }
    if (result[key] && values?.[key] === undefined) {
      return fail('construction', 'controlled-value-required', `Controlled ${key} requires an initial value.`, { key })
    }
  }
  return ok(Object.freeze(result))
}

function validateSlices(
  model: TabularModel,
  values: TabularControlledValues,
): TabularResult<Required<TabularControlledValues>> {
  const query = values.query
  const rowSelection = values.rowSelection
  const columnState = values.columnState
  const accessState = values.accessState
  const expansion = values.expansion
  const detailExpansion = values.detailExpansion
  if (query === undefined || rowSelection === undefined || columnState === undefined || accessState === undefined
    || expansion === undefined || detailExpansion === undefined) {
    return fail('construction', 'invalid-controlled-shape', 'Every Tabular state slice must be present.')
  }
  const canonicalQuery = canonicalizeTabularStateQuery(model, query)
  if (!canonicalQuery.ok) return canonicalQuery
  const canonicalSelection = canonicalizeRowSelection(rowSelection, model.limits)
  if (!canonicalSelection.ok) return canonicalSelection
  const heldSelection = checkSelectionMode(model.selection, canonicalSelection.value)
  if (!heldSelection.ok) return fail('construction', heldSelection.error.code, heldSelection.error.message, heldSelection.error.details)
  const columnResult = canonicalizeTabularColumnState(columnState, model.columns, model.headers)
  if (!columnResult.ok) return columnResult
  const canonicalAccess = canonicalizeTabularAccessState(accessState)
  if (!canonicalAccess.ok) return canonicalAccess
  const canonicalExpansion = canonicalizeTabularExpansion(expansion, model.limits)
  if (!canonicalExpansion.ok) return canonicalExpansion
  const canonicalDetails = canonicalizeTabularExpansion(detailExpansion, model.limits)
  if (!canonicalDetails.ok) return canonicalDetails
  return ok(Object.freeze({
    query: canonicalQuery.value,
    rowSelection: canonicalSelection.value,
    columnState: columnResult.value,
    accessState: canonicalAccess.value,
    expansion: canonicalExpansion.value,
    detailExpansion: canonicalDetails.value,
  }))
}

function controlledSubset(model: TabularModel, state: TabularState): TabularControlledValues {
  const result: {
    query?: TabularQuery
    rowSelection?: TabularRowSelection
    columnState?: TabularColumnState
    accessState?: TabularAccessState
    expansion?: readonly string[]
    detailExpansion?: readonly string[]
  } = {}
  for (const key of CONTROLLED_KEYS) if (model.controlled[key]) result[key] = state[key] as never
  return result
}

function ceiling<T>(code: Parameters<typeof fail<T>>[1], actual: number, limit: number): TabularResult<T> {
  return fail('resource-rejection', code, 'Tabular state exceeds its configured ceiling.', { actual, ceiling: limit })
}

function parseLength(input: string, start: number): { readonly length: number; readonly end: number } | null {
  const separator = input.indexOf(':', start)
  if (separator === -1) return null
  const digits = input.slice(start, separator)
  if (!/^(?:0|[1-9]\d*)$/u.test(digits)) return null
  const length = Number(digits)
  return Number.isSafeInteger(length) ? { length, end: separator + 1 } : null
}

export type {
  TabularAcceptedViewState,
  TabularAccessState,
  TabularCellAddress,
  TabularCellDisplayState,
  TabularCellRecord,
  TabularCellID,
  TabularCellCommit,
  TabularCellStatusEntry,
  TabularCellStatuses,
  TabularColumnCapability,
  TabularCommitEntry,
  TabularCommitMode,
  TabularCommitRecord,
  TabularCommitStatus,
  TabularCommits,
  TabularValueChange,
  TabularValueChangeInput,
  TabularColumnDefinition,
  TabularColumnExtents,
  TabularColumnID,
  TabularColumnMoveTarget,
  TabularColumnState,
  TabularCommand,
  TabularControlledValues,
  TabularError,
  TabularErrorCode,
  TabularEvent,
  TabularGroupID,
  TabularGroupStatus,
  TabularHeaderNode,
  TabularHeaderNodeID,
  TabularHeaderLayout,
  TabularLimits,
  TabularLoadStatus,
  TabularModel,
  TabularOptions,
  TabularPageCursors,
  TabularPageInfo,
  TabularPinOffsets,
  TabularPinRegion,
  TabularProjectedRow,
  TabularProjectionGeneration,
  TabularRequestFailure,
  TabularRequestState,
  TabularResult,
  TabularRow,
  TabularLeafRow,
  TabularGroupRow,
  TabularRowGap,
  TabularDetailRow,
  TabularRowID,
  TabularRowSelection,
  TabularRowSpanDefinition,
  TabularSelectionAnchor,
  TabularSelectionMode,
  TabularSelectionRules,
  TabularSnapshot,
  TabularCellSpan,
  TabularColumnSpanDefinition,
  TabularColumnSpanPolicy,
  TabularSpanDiagnostic,
  TabularSpanEqualityPolicy,
  TabularSpanPolicies,
  TabularSpanProjection,
  TabularState,
  TabularUpdate,
  TabularWindowBlock,
  TabularWireValue,
  TabularWireCells,
} from '../tabular.contracts.js'
