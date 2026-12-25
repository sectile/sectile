import { unwrap } from '@sectile/core/result'
import { checkPageAnswer, countLeaves, deriveSafeTabularPageStart, hasNoClosedGroup, sameCount } from '../model/access.js'
import { fail, ok, validateID } from '../foundation.js'
import { checkResponseRowBudget, createClientWindowReader, createContextParentIndexes, nextClientViewRevision, preparedViewOf, retainRemovedRowIDs } from './source.view.js'
import { canonicalizeTabularStateQuery, tryCreateTabularModel, tryResolveTabularLimits } from '../model/model.js'
import { tryCreateTabularQuery } from './query.js'
import type {
  TabularAccessRange,
  TabularAggregationPolicy,
  TabularClientSourceOptions,
  TabularColumnDefinition,
  TabularColumnSchema,
  TabularComparisonPolicy,
  TabularCount,
  TabularGroupID,
  TabularLimits,
  TabularPageInfo,
  TabularRequest,
  TabularRequestAccess,
  TabularResolvedRow,
  TabularResult,
  TabularRow,
  TabularRowID,
  TabularSource,
  TabularSort,
  TabularQuery,
  TabularPivotValue,
  TabularView,
  TabularViewResponse,
  TabularWireValue,
} from '../tabular.contracts.js'

const EMPTY_ROW_IDS: readonly string[] = Object.freeze([])
const VISITED_ROW = Object.freeze(ok(true as const))

interface ClientSource<RecordValue> extends TabularSource {
  readonly options: TabularClientSourceOptions<RecordValue>
  readonly limits: TabularLimits
  readonly staticColumnIDs: ReadonlySet<string>
  resolveProjection(request: TabularRequest): TabularResult<ClientProjectionStage<RecordValue>>
  resolveRows(request: TabularRequest, rowIDs: readonly TabularRowID[]): TabularResult<readonly TabularResolvedRow[]>
}

interface ClientSourceStage<RecordValue> {
  readonly sourceGeneration: number
  readonly records: readonly ClientRecordItem<RecordValue>[]
}

interface ClientQueryStage<RecordValue> {
  readonly source: ClientSourceStage<RecordValue>
  readonly queryRevision: number
  readonly prepared: ClientPreparedProjection<RecordValue>
}

interface ClientProjectionStage<RecordValue> {
  readonly query: ClientQueryStage<RecordValue>
  readonly expansionRevision: number
  readonly rowCount: number
  readonly matchingLeafCount: TabularCount
  readonly visibleRowCount: TabularCount
  readonly readRows: (start: number, end: number) => TabularResult<readonly TabularResolvedRow[]>
}

class ClientSourceRuntime<RecordValue> implements ClientSource<RecordValue> {
  // sourceGeneration covers records, row/value accessors, and callback-policy observations.
  public readonly options: TabularClientSourceOptions<RecordValue>
  public readonly limits: TabularLimits
  public readonly staticColumnIDs: ReadonlySet<string>
  #s: ClientSourceStage<RecordValue> | null = null
  #q: ClientQueryStage<RecordValue> | null = null
  #p: ClientProjectionStage<RecordValue> | null = null
  #byID: Map<TabularRowID, ClientRecordItem<RecordValue>> | null = null
  #g = -1
  #r = 0
  #b = false

  public constructor(options: TabularClientSourceOptions<RecordValue>, limits: TabularLimits) {
    this.options = options
    this.limits = limits
    this.staticColumnIDs = new Set(options.columnSchema.columns.map((column) => column.id))
  }

  public resolve(request: TabularRequest): TabularResult<TabularViewResponse> {
    if (this.#b) return fail('transition-rejection', 'source-policy-failed', 'Client source reentrancy.')
    this.#b = true
    try {
      const normalized = normalizeRequest(request, this.limits)
      if (!normalized.ok) return normalized
      request = normalized.value
      if (this.#g >= 0 && request.sourceGeneration < this.#g) {
        return fail('transition-rejection', 'stale-source-generation', 'Client source generation cannot move backward.')
      }
      const viewRevision = nextClientViewRevision(this.#g, request.sourceGeneration, this.#r)
      if (!viewRevision.ok) return viewRevision
      const response = resolveClient(this, request, viewRevision.value)
      if (response.ok) {
        this.#g = request.sourceGeneration
        this.#r = response.value.viewRevision
      }
      return response
    } finally {
      this.#b = false
    }
  }

  /** The records of one source generation, normalized once and kept until the generation moves. */
  #stage(sourceGeneration: number): TabularResult<ClientSourceStage<RecordValue>> {
    const source = this.#s
    if (source !== null && source.sourceGeneration === sourceGeneration) return ok(source)
    const normalized = normalizeClientRecords(this, sourceGeneration)
    if (!normalized.ok) return normalized
    this.#s = normalized.value
    this.#q = null
    this.#p = null
    this.#byID = null
    return normalized
  }

  /**
   * Rows by identity, from an index built on the first request of a generation: O(n) once, then O(k) for k
   * identities. An identity the source does not hold is left out.
   */
  public resolveRows(request: TabularRequest, rowIDs: readonly TabularRowID[]): TabularResult<readonly TabularResolvedRow[]> {
    const stage = this.#stage(request.sourceGeneration)
    if (!stage.ok) return stage
    let byID = this.#byID
    if (byID === null) {
      byID = new Map()
      for (const item of stage.value.records) byID.set(item.rowID, item)
      this.#byID = byID
    }
    const rows: TabularResolvedRow[] = []
    for (const rowID of rowIDs) {
      const item = byID.get(rowID)
      if (item === undefined) continue
      const row = createClientLeafRow(this, item, this.options.columnSchema.columns)
      if (!row.ok) return row
      rows.push(row.value)
    }
    return ok(Object.freeze(rows))
  }

  public resolveProjection(request: TabularRequest): TabularResult<ClientProjectionStage<RecordValue>> {
    const staged = this.#stage(request.sourceGeneration)
    if (!staged.ok) return staged
    const source = staged.value
    let query = this.#q
    if (query === null
      || query.source !== source
      || query.queryRevision !== request.queryRevision
      || query.prepared.schema.revision < request.columnSchemaRevision) {
      const filtered = filterAndSortClientRecords(this, source.records, request.query)
      if (!filtered.ok) return filtered
      const prepared = prepareClientProjection(this, filtered.value, request.query, request)
      if (!prepared.ok) return prepared
      query = Object.freeze({
        source,
        queryRevision: request.queryRevision,
        prepared: prepared.value,
      })
      this.#q = query
      this.#p = null
    }
    const retained = this.#p
    if (retained !== null
      && retained.query === query
      && retained.expansionRevision === request.expansionRevision) {
      return ok(retained)
    }
    const projection = projectClientExpansion(query.prepared, request.expansion)
    if (!projection.ok) return projection
    const { rowCount, readRows } = projection.value
    const stage = Object.freeze({
      query,
      expansionRevision: request.expansionRevision,
      rowCount,
      matchingLeafCount: Object.freeze({ kind: 'known' as const, value: query.prepared.records.length }),
      visibleRowCount: Object.freeze({ kind: 'known' as const, value: rowCount }),
      readRows,
    })
    this.#p = stage
    return ok(stage)
  }
}

export function createClientTabularSource<RecordValue>(
  options: TabularClientSourceOptions<RecordValue>,
): TabularSource {
  return unwrap(tryCreateClientTabularSource(options))
}

function tryCreateClientTabularSource<RecordValue>(
  options: TabularClientSourceOptions<RecordValue>,
): TabularResult<ClientSource<RecordValue>> {
  if (options === null || typeof options !== 'object') {
    return fail('construction', 'invalid-source', 'Client source options require records, getRowID, and getValue.')
  }
  let recordsInput: readonly RecordValue[]
  let recordCount: number
  let columnSchema: TabularColumnSchema
  let getRowID: TabularClientSourceOptions<RecordValue>['getRowID']
  let getValue: TabularClientSourceOptions<RecordValue>['getValue']
  let cellMaterialization: TabularClientSourceOptions<RecordValue>['cellMaterialization']
  let policies: TabularClientSourceOptions<RecordValue>['policies']
  let limitsInput: TabularClientSourceOptions<RecordValue>['limits']
  try {
    recordsInput = options.records
    columnSchema = options.columnSchema
    getRowID = options.getRowID
    getValue = options.getValue
    cellMaterialization = options.cellMaterialization
    policies = options.policies
    limitsInput = options.limits
    if (!Array.isArray(recordsInput) || typeof getRowID !== 'function' || typeof getValue !== 'function') {
      return fail('construction', 'invalid-source', 'Client source options require records, getRowID, and getValue.')
    }
    recordCount = recordsInput.length
  } catch {
    return fail('construction', 'invalid-source', 'Client source options must be readable.')
  }
  if (cellMaterialization !== undefined && cellMaterialization !== 'eager' && cellMaterialization !== 'access-range') {
    return fail('construction', 'invalid-source', 'Client source cell materialization must be eager or access-range.')
  }
  const schema = validateColumnSchema(columnSchema, limitsInput)
  if (!schema.ok) return schema
  const limits = schema.value.limits
  if (recordCount > limits.maxScanRecords) {
    return fail('resource-rejection', 'scan-record-ceiling-exceeded', 'Client records exceed the scan ceiling.', {
      actual: recordCount,
      ceiling: limits.maxScanRecords,
    })
  }
  const records = new Array<RecordValue>(recordCount)
  try {
    for (let index = 0; index < recordCount; index += 1) records[index] = recordsInput[index]!
  } catch {
    return fail('construction', 'invalid-source', 'Client records must be readable.')
  }
  const source = new ClientSourceRuntime(Object.freeze({
    records: Object.freeze(records),
    columnSchema: schema.value.schema,
    getRowID,
    getValue,
    ...(cellMaterialization === undefined ? {} : { cellMaterialization }),
    ...(policies === undefined ? {} : { policies }),
  }), limits)
  return ok(source)
}

export function resolveClientTabularRequest(
  source: TabularSource,
  request: TabularRequest,
): TabularResult<TabularViewResponse> {
  if (source === null || typeof source !== 'object' || typeof source.resolve !== 'function') {
    return fail('construction', 'invalid-source', 'Tabular source must expose a synchronous resolve function.')
  }
  try {
    const result = source.resolve(request)
    if (result === null || typeof result !== 'object' || typeof result.ok !== 'boolean') {
      return fail('transition-rejection', 'invalid-source', 'Tabular source returned an invalid Result.')
    }
    return result
  } catch (error) {
    return fail('transition-rejection', 'source-policy-failed', 'Tabular source execution threw.', {
      message: error instanceof Error ? error.message : String(error),
    })
  }
}

/** A request as plain JSON data: nothing frozen, shared or inherited, so any transport can carry it. */
export type TabularWireRequest = TabularRequest

/**
 * The wire form of a request. Equal requests serialize to equal text, because the keys have a fixed
 * order and every value is a fresh copy. Feed the result to `JSON.stringify` or any structured codec.
 */
export function toTabularWireRequest(request: TabularRequest): TabularWireRequest {
  const access = request.access
  return {
    protocolVersion: 1,
    requestID: request.requestID,
    sourceGeneration: request.sourceGeneration,
    queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision,
    columnSchemaRevision: request.columnSchemaRevision,
    query: JSON.parse(JSON.stringify(request.query)) as TabularQuery,
    expansion: [...request.expansion],
    access: access.kind === 'page'
      ? { kind: 'page', page: access.page, itemsPerPage: access.itemsPerPage, cursor: access.cursor }
      : access.kind === 'rows'
        ? { kind: 'rows', rowIDs: [...access.rowIDs] }
        : {
            kind: 'window',
            start: access.start,
            count: access.count,
            ...(access.direction === undefined ? {} : { direction: access.direction }),
            ...(access.anchorRowID === undefined ? {} : { anchorRowID: access.anchorRowID }),
          },
  }
}

/**
 * Admits a request that arrived over the wire (the parsed body of a call, never trusted) with the
 * same shape, identity and size checks the client source applies. `limits` are the server's own
 * ceilings. The result is a request a server can pass to `validateTabularQuery` and to
 * `resolveClientTabularRequest`.
 */
export function parseTabularWireRequest(input: unknown, limits?: Partial<TabularLimits>): TabularResult<TabularRequest> {
  const resolved = tryResolveTabularLimits(limits)
  return resolved.ok ? normalizeRequest(input as TabularRequest, resolved.value) : resolved
}

/**
 * Checks a query against the columns it targets with the checks the controller applies: shape,
 * identity and size limits, then that every sort, column filter, group, aggregate and pivot column
 * exists and declares the capability. A server that runs it rejects the queries a client table
 * would never send.
 */
export function validateTabularQuery(
  query: TabularQuery,
  columnSchema: Pick<TabularColumnSchema, 'columns'>,
  limits?: Partial<TabularLimits>,
): TabularResult<TabularQuery> {
  const resolved = tryResolveTabularLimits(limits)
  return resolved.ok ? canonicalizeTabularStateQuery({ columns: columnSchema.columns, limits: resolved.value }, query) : resolved
}

/** A leaf row as a server gives it: without a `kind`, and a cell without a value may be absent. */
export interface TabularPlainRow<Cells extends object = Readonly<Record<string, TabularWireValue | undefined>>> {
  readonly kind?: undefined
  readonly id: TabularRowID
  readonly cells: Cells
}

/**
 * The rows a remote source read for one request, and what it knows about the others: a `total`, a `nextCursor` or
 * whether a page follows. Without any of it no page follows, unless an earlier page of the same query told a total that
 * says so. A list that is read page by page follows the same rules.
 */
export interface TabularAnswer<Row extends TabularRow | TabularPlainRow = TabularRow | TabularPlainRow> {
  /** Every page but the last is full. */
  readonly rows: readonly Row[]
  /** How many rows match on all pages. It stands for both counts below, which differ only in a grouped table. */
  readonly total?: number | undefined
  /** The cursor of the next page, or null on the last one. The request for that page carries it as `access.cursor`. */
  readonly nextCursor?: string | null | undefined
  readonly previousCursor?: string | null | undefined
  /** Whether a page follows, for a source that knows neither a total nor a cursor. */
  readonly hasNextPage?: boolean | undefined
  readonly matchingLeafCount?: number | 'unknown' | undefined
  readonly visibleRowCount?: number | 'unknown' | undefined
  readonly removedRowIDs?: readonly TabularRowID[] | undefined
  /** The way on from this page as one object, in place of the three fields above. */
  readonly pageInfo?: TabularPageInfo | undefined
}

/** An answer with the columns its rows belong to. */
export interface TabularResponseInput<Row extends TabularRow | TabularPlainRow = TabularRow | TabularPlainRow> extends TabularAnswer<Row> {
  readonly columns: TabularColumnSchema['columns']
  readonly headers?: TabularColumnSchema['headers']
}

/** The request fields a response echoes so the controller can match it to its request. */
export type TabularResponseIdentity = Pick<TabularRequest,
  'protocolVersion' | 'requestID' | 'sourceGeneration' | 'queryRevision' | 'expansionRevision' | 'access' | 'columnSchemaRevision'>

const tabularCount = (value: number | 'unknown'): TabularCount =>
  value === 'unknown' ? { kind: 'unknown' } : { kind: 'known', value }

/**
 * Answers a request with rows a remote source read, echoing the request's identity and revisions. Plain rows become
 * leaf rows with a null for each column they have no cell for. Cost: O(rows x columns) for plain rows, O(rows) else.
 */
export function createTabularViewResponse<Row extends TabularRow = TabularRow>(
  request: TabularResponseIdentity,
  { columns, headers = [], rows: given, removedRowIDs = [], ...answer }: TabularResponseInput<Row | TabularPlainRow>,
): TabularViewResponse<Row> {
  const { total } = answer
  const plain = given.some((row) => row.kind === undefined)
  const paths = plain ? columns.map(({ id }) => ({ id, segments: parseCellPath(id, MAX_CELL_PATH) })) : []
  const rows = (plain ? given.map((row) => row.kind === undefined ? completeRow(row, paths) : row) : given) as readonly Row[]
  const whole = isWholeAnswer(request.access, answer)
  const visibleRowCount = answer.visibleRowCount ?? total ?? (whole ? rows.length : 'unknown')
  const matchingLeafCount = answer.matchingLeafCount ?? total ?? (whole && answer.visibleRowCount === undefined && hasNoClosedGroup(rows) ? countLeaves(rows) : 'unknown')
  const pageInfo = answer.pageInfo ?? pageInfoOf(request.access, answer, visibleRowCount)
  return {
    protocolVersion: request.protocolVersion,
    requestID: request.requestID,
    sourceGeneration: request.sourceGeneration,
    queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision,
    viewRevision: request.requestID,
    access: request.access,
    rows,
    matchingLeafCount: tabularCount(matchingLeafCount),
    visibleRowCount: tabularCount(visibleRowCount),
    columnSchema: { revision: request.columnSchemaRevision, columns, headers },
    removedRowIDs,
    ...(pageInfo === undefined ? {} : { pageInfo }),
  }
}

type TabularAnswerLinks = Pick<TabularAnswer, 'nextCursor' | 'previousCursor' | 'hasNextPage' | 'pageInfo'>

/**
 * Rows from the start of the table that come without a word about others are all of its rows. For a page the table
 * decides it, because an earlier page may have told more.
 */
function isWholeAnswer(access: TabularRequestAccess, { nextCursor, previousCursor, hasNextPage, pageInfo }: TabularAnswerLinks): boolean {
  return nextCursor === undefined && previousCursor === undefined && hasNextPage === undefined && pageInfo === undefined
    && (access.kind === 'rows' || (access.kind === 'window' && access.start === 0))
}

/** What an answer tells about the neighbours of a page, or nothing where it does not tell of them. A window has no cursors. */
function pageInfoOf(access: TabularRequestAccess, { nextCursor, previousCursor, hasNextPage }: TabularAnswerLinks, count: number | 'unknown'): TabularPageInfo | undefined {
  if (access.kind !== 'page') return hasNextPage === undefined ? undefined : { hasNextPage }
  if (nextCursor === undefined && previousCursor === undefined && hasNextPage === undefined) return undefined
  return {
    hasNextPage: hasNextPage ?? (nextCursor === undefined ? count !== 'unknown' && access.page * access.itemsPerPage < count : nextCursor !== null),
    ...(nextCursor === undefined ? {} : { nextCursor }),
    ...(previousCursor === undefined ? {} : { previousCursor }),
  }
}

/** How deep a column id such as `address.city` may point into a plain row; it is the default depth of a cell value. */
const MAX_CELL_PATH = 32

function completeRow(row: TabularPlainRow, columns: readonly { readonly id: string; readonly segments: readonly CellPathSegment[] | null }[]): TabularRow {
  const cells = Object.fromEntries(Object.entries(row.cells).map(([id, value]) => [id, value ?? null]))
  for (const { id, segments } of columns) if (!hasCellValue(cells, id, segments)) cells[id] = null
  return { kind: 'leaf', id: row.id, cells }
}

/**
 * Answers a new controller's first request before the controller exists, for its `initialView`.
 * A new controller starts every revision at zero, and its first request takes request revision one.
 */
export function createInitialTabularViewResponse<Row extends TabularRow = TabularRow>(
  access: TabularAccessRange,
  input: TabularResponseInput<Row | TabularPlainRow>,
): TabularViewResponse<Row> {
  return createTabularViewResponse({
    protocolVersion: 1, requestID: 1, sourceGeneration: 0, queryRevision: 0, expansionRevision: 0, columnSchemaRevision: 0, access,
  }, input)
}

export function synchronizeTabularView(
  request: TabularRequest,
  response: TabularViewResponse,
  currentView: TabularView | null = null,
  limitsInput?: Partial<TabularLimits>,
): TabularResult<TabularView> {
  if (response === null || typeof response !== 'object') {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Tabular response must be an object.')
  }
  const prepared = preparedViewOf(response, request, currentView)
  if (prepared !== undefined) return ok(prepared)
  let protocolVersion: unknown
  let requestID: unknown
  let sourceGeneration: unknown
  let queryRevision: unknown
  let expansionRevision: unknown
  let viewRevision: unknown
  let accessInput: unknown
  let matchingLeafCountInput: unknown
  let visibleRowCountInput: unknown
  let rowsInput: unknown
  let rowCount: number
  let removedRowIDsInput: unknown
  let columnSchemaInput: unknown
  let pageInfoInput: unknown
  try {
    protocolVersion = response.protocolVersion
    requestID = response.requestID
    sourceGeneration = response.sourceGeneration
    queryRevision = response.queryRevision
    expansionRevision = response.expansionRevision
    viewRevision = response.viewRevision
    accessInput = response.access
    matchingLeafCountInput = response.matchingLeafCount
    visibleRowCountInput = response.visibleRowCount
    rowsInput = response.rows
    if (Array.isArray(rowsInput)) {
      rowCount = rowsInput.length
      if (!isNonNegativeSafeInteger(rowCount)) return fail('transition-rejection', 'response-envelope-mismatch', 'Response rows require a safe array length.')
    } else rowCount = Infinity
    removedRowIDsInput = response.removedRowIDs
    columnSchemaInput = response.columnSchema
    pageInfoInput = response.pageInfo
  } catch {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Tabular response properties must be readable.')
  }
  const schema = validateColumnSchema(columnSchemaInput as TabularColumnSchema, limitsInput)
  if (!schema.ok) return transitionFailure(schema)
  const limits = schema.value.limits
  const requestInput = normalizeRequest(request, limits)
  if (!requestInput.ok) return transitionFailure(requestInput)
  request = requestInput.value
  const access = normalizeAccess(accessInput, limits)
  if (!access.ok) return access
  // Rows by identity answer an export, never a view, so no view is built from them.
  if (access.value.kind === 'rows' || request.access.kind === 'rows') {
    return fail('transition-rejection', 'response-envelope-mismatch', 'A rows request does not synchronize a view.')
  }
  if (protocolVersion !== 1
    || requestID !== request.requestID
    || sourceGeneration !== request.sourceGeneration
    || queryRevision !== request.queryRevision
    || expansionRevision !== request.expansionRevision
    || !sameAccess(access.value, request.access)) {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Response does not echo the active request envelope.')
  }
  if (typeof viewRevision !== 'number' || !isNonNegativeSafeInteger(viewRevision)
    || (currentView !== null
      && currentView.sourceGeneration === sourceGeneration
      && viewRevision <= currentView.viewRevision)) {
    return fail('transition-rejection', 'stale-view-revision', 'Response view revision must be strictly newer in its source generation.', {
      viewRevision,
      currentViewRevision: currentView?.viewRevision ?? null,
    })
  }
  if (schema.value.schema.revision < request.columnSchemaRevision) {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Response column schema revision predates the request.')
  }
  const matchingLeafCount = validateCount(matchingLeafCountInput, 'matchingLeafCount')
  if (!matchingLeafCount.ok) return matchingLeafCount
  const visibleRowCount = validateCount(visibleRowCountInput, 'visibleRowCount')
  if (!visibleRowCount.ok) return visibleRowCount
  const pageInfo = normalizePageInfo(pageInfoInput, request.access.kind, limits)
  if (!pageInfo.ok) return pageInfo
  const exceeded = checkResponseRowBudget(rowCount, schema.value.schema.columns.length, limits)
  if (exceeded !== null) return exceeded
  const rows = normalizeRows(rowsInput as readonly TabularRow[], rowCount, schema.value.schema.columns, limits)
  if (!rows.ok) return rows
  let removed: ReturnType<typeof normalizeIDs>
  try {
    removed = normalizeIDs(removedRowIDsInput as readonly string[], 'removedRowID', limits, limits.maxScanRecords)
  } catch {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Removed row identities must be readable.')
  }
  if (!removed.ok) return removed
  const crossInvariant = validateResponseCrossInvariants(
    request as TabularRequest & { readonly access: TabularAccessRange },
    rows.value.rows,
    removed.value,
    matchingLeafCount.value,
    visibleRowCount.value,
  )
  if (crossInvariant !== null) return crossInvariant
  const told = { visibleRowCount: visibleRowCount.value, matchingLeafCount: matchingLeafCount.value }
  const counts = access.value.kind === 'page' ? checkPageAnswer(access.value, { rows: rows.value.rows, pageInfo: pageInfo.value, ...told }) : ok(told)
  if (!counts.ok) return counts
  const view = Object.freeze({
    requestID: requestID as number,
    sourceGeneration: sourceGeneration as number,
    queryRevision: queryRevision as number,
    expansionRevision: expansionRevision as number,
    viewRevision: viewRevision as number,
    access: access.value,
    ...counts.value,
    rows: rows.value.rows,
    columnSchema: schema.value.schema,
    pageInfo: pageInfo.value,
    windowBlocks: null,
  })
  return ok(retainRemovedRowIDs(view, removed.value, rows.value.indexes))
}

/** Neighbour information of a page response; windows may only say where the data ends. */
function normalizePageInfo(
  input: unknown,
  kind: TabularAccessRange['kind'],
  limits: Pick<TabularLimits, 'maxIDCodeUnits'>,
): TabularResult<TabularPageInfo | null> {
  if (input === undefined) return ok(null)
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return fail('transition-rejection', 'response-envelope-mismatch', 'pageInfo must be an object.')
  }
  try {
    const { hasNextPage, nextCursor, previousCursor } = input as TabularPageInfo
    if (typeof hasNextPage !== 'boolean') return fail('transition-rejection', 'response-envelope-mismatch', 'pageInfo.hasNextPage must be a boolean.')
    for (const cursor of [nextCursor, previousCursor]) {
      if (cursor !== undefined && cursor !== null && (typeof cursor !== 'string' || validateID(cursor, 'cursor', limits) !== null)) {
        return fail('transition-rejection', 'response-envelope-mismatch', 'pageInfo cursors must be null or bounded well-formed strings.')
      }
    }
    if (kind === 'window' && (nextCursor !== undefined || previousCursor !== undefined)) {
      return fail('transition-rejection', 'response-envelope-mismatch', 'Window responses cannot carry cursors.')
    }
    return ok(Object.freeze({
      hasNextPage,
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }))
  } catch {
    return fail('transition-rejection', 'response-envelope-mismatch', 'pageInfo properties must be readable.')
  }
}

function resolveClient<RecordValue>(
  source: ClientSource<RecordValue>,
  request: TabularRequest,
  viewRevision: number,
): TabularResult<TabularViewResponse> {
  if (request.columnSchemaRevision !== 0
    && request.columnSchemaRevision < source.options.columnSchema.revision) {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Request column schema revision predates the client source.')
  }
  const access = request.access
  if (access.kind === 'rows') {
    const found = source.resolveRows(request, access.rowIDs)
    if (!found.ok) return found
    const count = Object.freeze({ kind: 'known' as const, value: found.value.length })
    return ok(Object.freeze({
      protocolVersion: 1,
      requestID: request.requestID,
      sourceGeneration: request.sourceGeneration,
      queryRevision: request.queryRevision,
      expansionRevision: request.expansionRevision,
      viewRevision,
      access,
      matchingLeafCount: count,
      visibleRowCount: count,
      rows: found.value,
      columnSchema: source.options.columnSchema,
      removedRowIDs: EMPTY_ROW_IDS,
    }))
  }
  const projected = source.resolveProjection(request)
  if (!projected.ok) return projected
  const total = projected.value.rowCount
  const start = access.kind === 'page' ? deriveSafeTabularPageStart(access.page, access.itemsPerPage) : access.start
  const count = access.kind === 'page' ? access.itemsPerPage : access.count
  if (start === null) return fail('transition-rejection', 'response-envelope-mismatch', 'Requested page has no safe start.')
  // A range past the end holds no row; its count tells which rows remain.
  const rows = start >= total ? ok(Object.freeze([])) : projected.value.readRows(start, Math.min(total, start + count))
  if (!rows.ok) return rows
  return ok(Object.freeze({
    protocolVersion: 1,
    requestID: request.requestID,
    sourceGeneration: request.sourceGeneration,
    queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision,
    viewRevision,
    access: request.access,
    matchingLeafCount: projected.value.matchingLeafCount,
    visibleRowCount: projected.value.visibleRowCount,
    rows: rows.value,
    columnSchema: projected.value.query.prepared.schema,
    removedRowIDs: EMPTY_ROW_IDS,
  }))
}

function normalizeClientRecords<RecordValue>(
  source: ClientSource<RecordValue>,
  sourceGeneration: number,
): TabularResult<ClientSourceStage<RecordValue>> {
  const records: ClientRecordItem<RecordValue>[] = []
  const rowIDs = new Set<string>()
  for (let index = 0; index < source.options.records.length; index += 1) {
    const record = source.options.records[index]!
    let rowID: TabularRowID
    try {
      rowID = source.options.getRowID(record, index)
    } catch (error) {
      return policyFailure('getRowID', error)
    }
    const idError = validateID(rowID, 'rowID', source.limits)
    if (idError !== null) return { ok: false, error: idError }
    if (rowIDs.has(rowID)) return fail('construction', 'duplicate-identity', 'Client row IDs must be unique.', { rowID })
    rowIDs.add(rowID)
    records.push(Object.freeze({ record, rowID, inputIndex: index }))
  }
  return ok(Object.freeze({ sourceGeneration, records: Object.freeze(records) }))
}

function filterAndSortClientRecords<RecordValue>(
  source: ClientSource<RecordValue>,
  records: readonly ClientRecordItem<RecordValue>[],
  query: TabularQuery,
): TabularResult<readonly ClientRecordItem<RecordValue>[]> {
  let filtered = records
  for (const descriptor of query.filters) {
    if (descriptor.enabled === false) continue
    const policy = getOwnPolicy(source.options.policies?.predicates, descriptor.predicate)
    if (policy === undefined) return fail('construction', 'missing-policy-key', 'Filter predicate policy is not registered.', { policy: descriptor.predicate })
    const next: ClientRecordItem<RecordValue>[] = []
    for (const item of filtered) {
      try {
        if (policy(item.record, descriptor, source.options.getValue)) next.push(item)
      } catch (error) {
        return policyFailure(descriptor.predicate, error)
      }
    }
    filtered = next
  }
  if (query.sort.length === 0) return ok(filtered)
  // Each sort value is read once per record and descriptor. When the first descriptor's values repeat, they
  // are ranked among their distinct values, so its comparator runs O(u log u) times instead of over record
  // pairs. Later descriptors keep comparing the values of records the earlier ones tie, so their comparators
  // see the same values as a pairwise sort. Null placement is decided outside the direction negation.
  const count = filtered.length
  const rules: ClientSortRule[] = []
  for (const descriptor of query.sort) {
    const policy = getOwnPolicy(source.options.policies?.comparators, descriptor.comparator)
    if (policy === undefined) return fail('construction', 'missing-policy-key', 'Sort comparator policy is not registered.', { policy: descriptor.comparator })
    const values = new Array<TabularWireValue>(count)
    try {
      for (let index = 0; index < count; index += 1) values[index] = source.options.getValue(filtered[index]!.record, descriptor.columnID)
    } catch (error) {
      return policyFailure('getValue', error)
    }
    const rule = rules.length === 0 ? rankedSortRule(values, policy, descriptor) : ok(directSortRule(values, policy, descriptor))
    if (!rule.ok) return rule
    rules.push(rule.value)
  }
  const order = orderClientRecords(rules, count)
  if (!order.ok) return order
  const sorted = new Array<ClientRecordItem<RecordValue>>(count)
  for (let index = 0; index < count; index += 1) sorted[index] = filtered[order.value[index]!]!
  return ok(Object.freeze(sorted))
}

/** One sort descriptor over the filtered records: ascending ranks per record, or its values and comparator. */
type ClientSortRule =
  | { readonly ranks: Int32Array; readonly span: number }
  | {
      readonly ranks: null
      readonly values: readonly TabularWireValue[]
      readonly policy: TabularComparisonPolicy
      readonly descriptor: TabularSort
      readonly sign: 1 | -1
      readonly nullsFirst: boolean
    }

function directSortRule(
  values: readonly TabularWireValue[],
  policy: TabularComparisonPolicy,
  descriptor: TabularSort,
): ClientSortRule {
  return { ranks: null, values, policy, descriptor, sign: descriptor.direction === 'ascending' ? 1 : -1, nullsFirst: descriptor.nulls === 'first' }
}

// -0 keys apart from 0, so a comparator that tells them apart still sees both.
const NEGATIVE_ZERO = Symbol('-0')
// Ranking pays for one map operation per record; past this share of distinct values the comparator calls it
// saves no longer outweigh it, and a column whose first values are all distinct stops early.
const RANKED_DISTINCT_SHARE = 0.5
const RANKED_PROBE = 1_024

/**
 * Ranks one descriptor's values: distinct non-null values (by SameValueZero, -0 apart) are sorted once with
 * the comparator, values it calls equal share a rank, the direction reverses the ranks of non-null values,
 * and nulls take the rank before or after all of them. Like a pairwise sort, the comparator meets every
 * non-null value once two records hold one. O(n) reads and map operations plus O(u log u) comparator calls
 * for u distinct values, O(n + u) space. Mostly distinct values return the direct rule instead.
 */
function rankedSortRule(
  values: readonly TabularWireValue[],
  policy: TabularComparisonPolicy,
  descriptor: TabularSort,
): TabularResult<ClientSortRule> {
  const count = values.length
  const ceiling = count * RANKED_DISTINCT_SHARE
  const probe = count >= 4 * RANKED_PROBE ? RANKED_PROBE : -1
  const slots = new Int32Array(count)
  const distinct: TabularWireValue[] = []
  const slotOf = new Map<unknown, number>()
  let present = 0
  for (let index = 0; index < count; index += 1) {
    const value = values[index]
    if (value === null || value === undefined) {
      slots[index] = -1
      continue
    }
    present += 1
    const key = value === 0 && 1 / value < 0 ? NEGATIVE_ZERO : value
    let slot = slotOf.get(key)
    if (slot === undefined) {
      slot = distinct.length
      if (slot >= ceiling || (index === probe && slot === probe)) return ok(directSortRule(values, policy, descriptor))
      slotOf.set(key, slot)
      distinct.push(value)
    }
    slots[index] = slot
  }
  let failure: TabularResult<never> | null = null
  const compare = (left: number, right: number): number => {
    if (failure !== null) return 0
    const value = comparePolicy(policy, distinct[left]!, distinct[right]!, descriptor)
    if (typeof value === 'number') return value
    failure = value
    return 0
  }
  const unique = distinct.length
  const byValue = new Array<number>(unique)
  for (let slot = 0; slot < unique; slot += 1) byValue[slot] = slot
  byValue.sort(compare)
  const rankOfSlot = new Int32Array(unique)
  let rank = unique === 0 ? 0 : 1
  if (unique !== 0) rankOfSlot[byValue[0]!] = 1
  for (let position = 1; position < unique; position += 1) {
    if (compare(byValue[position - 1]!, byValue[position]!) !== 0) rank += 1
    rankOfSlot[byValue[position]!] = rank
  }
  // One distinct value held by several records: a pairwise sort compares it with itself.
  if (unique === 1 && present > 1) compare(0, 0)
  if (failure !== null) return failure
  // Ascending ranks run 1..rank; nulls take 0 or rank + 1 whatever the direction.
  const descending = descriptor.direction !== 'ascending'
  const nullRank = descriptor.nulls === 'first' ? 0 : rank + 1
  const ranks = new Int32Array(count)
  for (let index = 0; index < count; index += 1) {
    const slot = slots[index]!
    ranks[index] = slot < 0 ? nullRank : descending ? rank + 1 - rankOfSlot[slot]! : rankOfSlot[slot]!
  }
  return ok({ ranks, span: rank + 2 })
}

/** The comparator's finite result, or the failure its call or result is. */
function comparePolicy(
  policy: TabularComparisonPolicy,
  left: TabularWireValue,
  right: TabularWireValue,
  descriptor: TabularSort,
): number | TabularResult<never> {
  let value: number
  try {
    value = policy(left, right, descriptor)
  } catch (error) {
    return policyFailure(descriptor.comparator, error)
  }
  return Number.isFinite(value) ? value : fail('transition-rejection', 'source-policy-failed', 'Comparator policies must return finite numbers.')
}

/**
 * Record order by the rules, ties in input order. A single ranked rule whose rank and index fit one safe
 * integer sorts those keys natively as numbers; otherwise the rules compare per pair, later rules only
 * for records the earlier ones tie.
 */
function orderClientRecords(rules: readonly ClientSortRule[], count: number): TabularResult<ArrayLike<number>> {
  const only = rules.length === 1 ? rules[0]! : null
  if (only !== null && only.ranks !== null && only.span * count <= Number.MAX_SAFE_INTEGER) {
    const ranks = only.ranks
    const keys = new Float64Array(count)
    for (let index = 0; index < count; index += 1) keys[index] = ranks[index]! * count + index
    keys.sort()
    const order = new Uint32Array(count)
    for (let index = 0; index < count; index += 1) order[index] = keys[index]! % count
    return ok(order)
  }
  const order = new Array<number>(count)
  for (let index = 0; index < count; index += 1) order[index] = index
  let failure: TabularResult<never> | null = null
  order.sort((left, right) => {
    if (failure !== null) return 0
    for (const rule of rules) {
      if (rule.ranks !== null) {
        const difference = rule.ranks[left]! - rule.ranks[right]!
        if (difference !== 0) return difference
        continue
      }
      const leftValue = rule.values[left]
      const rightValue = rule.values[right]
      const leftNull = leftValue === null || leftValue === undefined
      if (leftNull || rightValue === null || rightValue === undefined) {
        if (leftNull && (rightValue === null || rightValue === undefined)) continue
        return leftNull === rule.nullsFirst ? -1 : 1
      }
      const value = comparePolicy(rule.policy, leftValue, rightValue, rule.descriptor)
      if (typeof value !== 'number') {
        failure = value
        return 0
      }
      if (value !== 0) return rule.sign * Math.sign(value)
    }
    return left - right
  })
  return failure ?? ok(order)
}

interface ClientRecordItem<RecordValue> {
  readonly record: RecordValue
  readonly rowID: TabularRowID
  readonly inputIndex: number
}

interface ClientGroupNode<RecordValue> {
  readonly id: string
  readonly label: TabularWireValue
  readonly depth: number
  readonly records: readonly ClientRecordItem<RecordValue>[]
  readonly children: readonly ClientGroupNode<RecordValue>[]
}

interface ClientPivotRuntime<RecordValue> {
  readonly value: TabularPivotValue<RecordValue>
  readonly aggregate: TabularQuery['aggregates'][number]
}

interface ClientPreparedProjection<RecordValue> {
  readonly source: ClientSource<RecordValue>
  readonly records: readonly ClientRecordItem<RecordValue>[]
  readonly query: TabularQuery
  readonly schema: TabularColumnSchema
  readonly pivots: readonly ClientPivotRuntime<RecordValue>[]
  readonly groups: readonly ClientGroupNode<RecordValue>[]
  readonly groupIDs: ReadonlySet<string>
  readonly leafRows: Map<string, TabularResolvedRow>
  readonly groupCells: Map<string, Readonly<Record<string, TabularWireValue>>>
}

type ClientIndexedRow<RecordValue> =
  | { readonly kind: 'leaf'; readonly item: ClientRecordItem<RecordValue> }
  | {
      readonly kind: 'group'
      readonly group: ClientGroupNode<RecordValue>
      readonly depth: number
      readonly parentGroupID: string | null
      readonly expanded: boolean
    }

function prepareClientProjection<RecordValue>(
  source: ClientSource<RecordValue>,
  records: readonly ClientRecordItem<RecordValue>[],
  query: TabularQuery,
  request: TabularRequest,
): TabularResult<ClientPreparedProjection<RecordValue>> {
  const pivotProjection = resolveClientPivots(source, records, query, request)
  if (!pivotProjection.ok) return pivotProjection
  const grouped = query.groups.length !== 0
  if (!grouped && pivotProjection.value.pivots.length > 0) {
    return fail('transition-rejection', 'invalid-query-descriptor', 'Client pivot projection requires at least one grouping descriptor.')
  }
  if (grouped && source.options.cellMaterialization === 'access-range') {
    for (const descriptor of query.aggregates) {
      if (getOwnPolicy(source.options.policies?.aggregation, descriptor.policy) === undefined) {
        return fail('construction', 'missing-policy-key', 'Aggregation policy is not registered.', { policy: descriptor.policy })
      }
    }
  }
  const groupIDs = new Set<string>()
  let groups: readonly ClientGroupNode<RecordValue>[] = []
  if (grouped) {
    const built = buildClientGroups(source, records, query, { depth: 0, parentGroupID: null }, groupIDs, new Set(records.map((item) => item.rowID)))
    if (!built.ok) return built
    groups = built.value
  }
  return ok(Object.freeze({
    source,
    records,
    query,
    schema: pivotProjection.value.schema,
    pivots: pivotProjection.value.pivots,
    groups,
    groupIDs,
    leafRows: new Map<string, TabularResolvedRow>(),
    groupCells: new Map<string, Readonly<Record<string, TabularWireValue>>>(),
  }))
}

function projectClientExpansion<RecordValue>(
  prepared: ClientPreparedProjection<RecordValue>,
  expansion: readonly string[],
): TabularResult<Pick<ClientProjectionStage<RecordValue>, 'rowCount' | 'readRows'>> {
  const { source, records, schema, groups } = prepared
  const grouped = groups.length !== 0
  if (source.options.cellMaterialization === 'access-range') {
    const bounds = { limits: source.limits, columns: schema.columns.length }
    const leaf = (item: ClientRecordItem<RecordValue>) => createClientLeafRow(source, item, schema.columns)
    if (!grouped) return ok({
      rowCount: records.length,
      readRows: createClientWindowReader((index) => leaf(records[index]!), null, bounds),
    })
    const indexed = buildClientExpansion<ClientIndexedRow<RecordValue>, RecordValue>(prepared, expansion,
      (group, parentGroupID, expanded) => ok({ kind: 'group', group, parentGroupID, expanded, depth: group.depth }),
      (item) => ok({ kind: 'leaf', item }),
    )
    if (!indexed.ok) return indexed
    const rows = indexed.value
    return ok({
      rowCount: rows.length,
      readRows: createClientWindowReader((index) => {
        const row = rows[index]!
        return row.kind === 'leaf' ? leaf(row.item) : materializeClientGroup(prepared, row.group, row.parentGroupID, row.expanded)
      }, createContextParentIndexes(rows), bounds),
    })
  }

  const pendingLeaves = grouped ? new Map<string, TabularResolvedRow>() : undefined
  const pendingGroups = grouped ? new Map<string, Readonly<Record<string, TabularWireValue>>>() : undefined
  const eager = buildClientExpansion(prepared, expansion,
    (group, parentID, expanded) => materializeClientGroup(prepared, group, parentID, expanded, pendingGroups),
    (item) => clientLeafRow(prepared, item, pendingLeaves),
  )
  if (!eager.ok) return eager
  pendingLeaves?.forEach((row, id) => prepared.leafRows.set(id, row))
  pendingGroups?.forEach((cells, id) => prepared.groupCells.set(id, cells))
  const rows = eager.value
  return ok({
    rowCount: rows.length,
    readRows: createClientWindowReader(rows, grouped ? createContextParentIndexes(rows) : null),
  })
}

function resolveClientPivots<RecordValue>(
  source: ClientSource<RecordValue>,
  records: readonly ClientRecordItem<RecordValue>[],
  query: TabularQuery,
  request: TabularRequest,
): TabularResult<{ readonly schema: TabularColumnSchema; readonly pivots: readonly ClientPivotRuntime<RecordValue>[] }> {
  const columns = [...source.options.columnSchema.columns]
  const headers = source.options.columnSchema.headers.length > 0
    ? [...source.options.columnSchema.headers]
    : columns.map((column) => Object.freeze({
        kind: 'column' as const,
        id: column.headerNodeID ?? column.id,
        columnID: column.id,
        ...(column.label === undefined ? {} : { label: column.label }),
      }))
  const columnIDs = new Set(columns.map((column) => column.id))
  const aggregateByID = new Map(query.aggregates.map((aggregate) => [aggregate.id, aggregate]))
  const pivots: ClientPivotRuntime<RecordValue>[] = []
  const policyRecords = query.pivots.length === 0
    ? null
    : Object.freeze(records.map((item) => item.record))
  for (const descriptor of query.pivots) {
    const policy = getOwnPolicy(source.options.policies?.pivot, descriptor.valuePolicy)
    if (policy === undefined) return fail('construction', 'missing-policy-key', 'Pivot value policy is not registered.', { policy: descriptor.valuePolicy })
    let values: readonly TabularPivotValue<RecordValue>[]
    try {
      values = policy(policyRecords!, descriptor, source.options.getValue)
    } catch (error) {
      return policyFailure(descriptor.valuePolicy, error)
    }
    if (!Array.isArray(values)) return fail('transition-rejection', 'source-policy-failed', 'Pivot policies must return an ordered array.')
    for (const value of values) {
      if (value === null || typeof value !== 'object' || typeof value.matches !== 'function') {
        return fail('transition-rejection', 'source-policy-failed', 'Pivot values require a column, header, aggregate ID, and matcher.')
      }
      const aggregate = aggregateByID.get(value.aggregateID)
      if (aggregate === undefined || !descriptor.aggregateIDs.includes(value.aggregateID)) {
        return fail('transition-rejection', 'invalid-query-descriptor', 'Pivot value references an aggregate outside its descriptor.', { aggregateID: value.aggregateID })
      }
      if (columnIDs.has(value.column.id)) return fail('transition-rejection', 'duplicate-identity', 'Pivot columns cannot collide with static or prior dynamic columns.', { columnID: value.column.id })
      columnIDs.add(value.column.id)
      columns.push(Object.freeze({ ...value.column }))
      headers.push(value.header)
      pivots.push(Object.freeze({ value, aggregate }))
      if (pivots.length > source.limits.maxPivotColumns) {
        return fail('resource-rejection', 'pivot-column-ceiling-exceeded', 'Pivot columns exceed the configured ceiling.')
      }
    }
  }
  const revision = pivots.length === 0
    ? Math.max(source.options.columnSchema.revision, request.columnSchemaRevision)
    : Math.max(source.options.columnSchema.revision, request.columnSchemaRevision, request.queryRevision)
  const validated = validateColumnSchema(Object.freeze({
    revision,
    columns: Object.freeze(columns),
    headers: Object.freeze(headers),
  }), source.limits)
  if (!validated.ok) return validated
  return ok(Object.freeze({ schema: validated.value.schema, pivots: Object.freeze(pivots) }))
}

function buildClientGroups<RecordValue>(
  source: ClientSource<RecordValue>,
  records: readonly ClientRecordItem<RecordValue>[],
  query: TabularQuery,
  level: { readonly depth: number; readonly parentGroupID: string | null },
  groupIDs: Set<string>,
  leafIDs: ReadonlySet<string>,
): TabularResult<readonly ClientGroupNode<RecordValue>[]> {
  const { depth } = level
  const descriptor = query.groups[depth]
  if (descriptor === undefined) return ok(Object.freeze([]))
  const policy = getOwnPolicy(source.options.policies?.grouping, descriptor.policy)
  if (policy === undefined) {
    return fail('construction', 'missing-policy-key', 'Grouping policy is not registered.', { policy: descriptor.policy })
  }
  const ordered = new Map<string, { label: TabularWireValue; records: ClientRecordItem<RecordValue>[] }>()
  for (const item of records) {
    let grouped
    try {
      grouped = policy(source.options.getValue(item.record, descriptor.columnID), descriptor, level)
    } catch (error) {
      return policyFailure(descriptor.policy, error)
    }
    const idError = validateID(grouped?.groupID, 'groupID', source.limits)
    if (idError !== null) return { ok: false, error: idError }
    if (leafIDs.has(grouped.groupID)) {
      return fail('construction', 'duplicate-identity', 'Synthetic group IDs cannot collide with leaf row IDs.', { groupID: grouped.groupID })
    }
    const label = normalizeWireValue(grouped.label, source.limits)
    if (!label.ok) return label
    const existing = ordered.get(grouped.groupID)
    if (existing === undefined) {
      if (groupIDs.has(grouped.groupID)) {
        return fail('construction', 'duplicate-identity', 'Grouping policies must return globally unique path IDs.', { groupID: grouped.groupID })
      }
      groupIDs.add(grouped.groupID)
      ordered.set(grouped.groupID, { label: label.value, records: [item] })
    } else {
      existing.records.push(item)
    }
  }
  const result: ClientGroupNode<RecordValue>[] = []
  for (const [id, group] of ordered) {
    const children = depth + 1 < query.groups.length
      ? buildClientGroups(source, group.records, query, { depth: depth + 1, parentGroupID: id }, groupIDs, leafIDs)
      : ok(Object.freeze([]) as readonly ClientGroupNode<RecordValue>[])
    if (!children.ok) return children
    result.push(Object.freeze({
      id,
      label: group.label,
      depth,
      records: Object.freeze(group.records),
      children: children.value,
    }))
  }
  return ok(Object.freeze(result))
}

function buildClientExpansion<Row, RecordValue>(
  prepared: ClientPreparedProjection<RecordValue>,
  expansion: readonly string[],
  groupRow: (group: ClientGroupNode<RecordValue>, parent: string | null, expanded: boolean) => TabularResult<Row>,
  leafRow: (item: ClientRecordItem<RecordValue>) => TabularResult<Row>,
): TabularResult<readonly Row[]> {
  const rows: Row[] = []
  if (prepared.groups.length === 0) {
    for (const item of prepared.records) {
      const row = leafRow(item)
      if (!row.ok) return row
      rows.push(row.value)
    }
    return ok(rows)
  }
  const expandedIDs = new Set(expansion)
  for (const groupID of expandedIDs) {
    if (!prepared.groupIDs.has(groupID)) {
      return fail('transition-rejection', 'response-envelope-mismatch', 'Expansion identifies an unknown group.', { groupID })
    }
  }
  const { maxRows } = prepared.source.limits
  const ceiling = () => fail('resource-rejection', 'row-ceiling-exceeded', 'Grouped visible rows exceed the configured ceiling.')
  const visitGroup = (group: ClientGroupNode<RecordValue>, parentID: string | null): TabularResult<true> => {
    if (rows.length >= maxRows) return ceiling()
    const expanded = expandedIDs.has(group.id)
    const head = groupRow(group, parentID, expanded)
    if (!head.ok) return head
    rows.push(head.value)
    if (!expanded) return VISITED_ROW
    if (group.children.length > 0) {
      for (const child of group.children) {
        const nested = visitGroup(child, group.id)
        if (!nested.ok) return nested
      }
    } else {
      for (const item of group.records) {
        if (rows.length >= maxRows) return ceiling()
        const leaf = leafRow(item)
        if (!leaf.ok) return leaf
        rows.push(leaf.value)
      }
    }
    return VISITED_ROW
  }
  for (const group of prepared.groups) {
    const result = visitGroup(group, null)
    if (!result.ok) return result
  }
  return ok(rows)
}

function materializeClientGroup<RecordValue>(
  prepared: ClientPreparedProjection<RecordValue>,
  group: ClientGroupNode<RecordValue>,
  parentGroupID: string | null,
  expanded: boolean,
  pending?: Map<string, Readonly<Record<string, TabularWireValue>>>,
): TabularResult<TabularResolvedRow> {
  const cells = clientGroupCells(prepared, group, pending)
  if (!cells.ok) return cells
  return ok(Object.freeze({
    kind: 'group', id: group.id, parentGroupID, depth: group.depth, expanded, cells: cells.value,
  }))
}

function clientGroupCells<RecordValue>(
  prepared: ClientPreparedProjection<RecordValue>,
  group: ClientGroupNode<RecordValue>,
  pending?: Map<string, Readonly<Record<string, TabularWireValue>>>,
): TabularResult<Readonly<Record<string, TabularWireValue>>> {
  const cached = pending === undefined ? undefined : prepared.groupCells.get(group.id) ?? pending.get(group.id)
  if (cached !== undefined) return ok(cached)
  const source = prepared.source
  const cells: Record<string, TabularWireValue> = {}
  for (const column of prepared.schema.columns) defineCell(cells, column.id, null)
  const aggregate = (records: readonly RecordValue[], descriptor: TabularQuery['aggregates'][number],
    policy: TabularAggregationPolicy<RecordValue>,
    columnID: string,
  ): TabularResult<true> => {
    let value: TabularWireValue
    try {
      value = policy(records, descriptor, source.options.getValue)
    } catch (error) {
      return policyFailure(descriptor.policy, error)
    }
    const normalized = normalizeWireValue(value, source.limits)
    if (!normalized.ok) return normalized
    defineCell(cells, columnID, normalized.value)
    return VISITED_ROW
  }
  for (const pivot of prepared.pivots) {
    const policy = getOwnPolicy(source.options.policies?.aggregation, pivot.aggregate.policy)
    if (policy === undefined) return fail('construction', 'missing-policy-key', 'Pivot aggregation policy is not registered.', { policy: pivot.aggregate.policy })
    const matchingRecords: RecordValue[] = []
    try {
      for (const item of group.records) if (pivot.value.matches(item.record)) matchingRecords.push(item.record)
    } catch (error) {
      return policyFailure(`pivot:${pivot.value.column.id}`, error)
    }
    const result = aggregate(matchingRecords, pivot.aggregate, policy, pivot.value.column.id)
    if (!result.ok) return result
  }
  const aggregateRecords = prepared.query.aggregates.length === 0
    ? null
    : Object.freeze(group.records.map((item) => item.record))
  for (const descriptor of prepared.query.aggregates) {
    const policy = getOwnPolicy(source.options.policies?.aggregation, descriptor.policy)
    if (policy === undefined) return fail('construction', 'missing-policy-key', 'Aggregation policy is not registered.', { policy: descriptor.policy })
    const result = aggregate(aggregateRecords!, descriptor, policy, descriptor.columnID)
    if (!result.ok) return result
  }
  const groupDescriptor = prepared.query.groups[group.depth]!
  defineCell(cells, groupDescriptor.columnID, group.label)
  Object.freeze(cells)
  pending?.set(group.id, cells)
  return ok(cells)
}

function clientLeafRow<RecordValue>(
  prepared: ClientPreparedProjection<RecordValue>,
  item: ClientRecordItem<RecordValue>,
  pending?: Map<string, TabularResolvedRow>,
): TabularResult<TabularResolvedRow> {
  const cached = prepared.leafRows.get(item.rowID) ?? pending?.get(item.rowID)
  if (cached !== undefined) return ok(cached)
  const row = createClientLeafRow(prepared.source, item, prepared.schema.columns)
  if (row.ok) (pending ?? prepared.leafRows).set(item.rowID, row.value)
  return row
}

function createClientLeafRow<RecordValue>(
  source: ClientSource<RecordValue>,
  item: ClientRecordItem<RecordValue>,
  columns: readonly TabularColumnDefinition[],
): TabularResult<TabularResolvedRow> {
  const cells: Record<string, TabularWireValue> = { ...leafCellTemplate(columns) }
  for (const column of columns) {
    let value: TabularWireValue
    if (!source.staticColumnIDs.has(column.id)) value = null
    else try {
        value = source.options.getValue(item.record, column.id)
      } catch (error) {
        return policyFailure(`accessor:${column.id}`, error)
      }
    const normalized = normalizeWireValue(value, source.limits)
    if (!normalized.ok) return normalized
    cells[column.id] = normalized.value
  }
  return ok(Object.freeze({ kind: 'leaf', id: item.rowID, cells: Object.freeze(cells) }))
}

function defineCell(cells: Record<string, TabularWireValue>, id: string, value: TabularWireValue): void {
  Object.defineProperty(cells, id, { value, enumerable: true, configurable: true })
}

// One template per column list holds every key as an own null data property. A leaf record copies it and
// assigns values to keys it already owns, which never reaches an inherited setter (`__proto__` included) and
// keeps fast properties at any column count, then freezes to the descriptors a definition per key leaves.
const leafCellTemplates = new WeakMap<readonly TabularColumnDefinition[], Readonly<Record<string, TabularWireValue>>>()

function leafCellTemplate(columns: readonly TabularColumnDefinition[]): Readonly<Record<string, TabularWireValue>> {
  let template = leafCellTemplates.get(columns)
  if (template === undefined) {
    const cells: Record<string, TabularWireValue> = {}
    for (const column of columns) Object.defineProperty(cells, column.id, { value: null, writable: true, enumerable: true, configurable: true })
    template = cells
    leafCellTemplates.set(columns, template)
  }
  return template
}

function normalizeRequest(request: TabularRequest, limits: TabularLimits): TabularResult<TabularRequest> {
  if (request === null || typeof request !== 'object') return fail(
    'transition-rejection', 'response-envelope-mismatch', 'Tabular request must be an object.',
  )
  try {
    const captured = {
      protocolVersion: request.protocolVersion,
      requestID: request.requestID,
      sourceGeneration: request.sourceGeneration,
      queryRevision: request.queryRevision,
      expansionRevision: request.expansionRevision,
      columnSchemaRevision: request.columnSchemaRevision,
      query: request.query,
      expansion: request.expansion,
      access: request.access,
    }
    const access = normalizeAccess(captured.access, limits)
    if (!access.ok) return access
    if (captured.protocolVersion !== 1) {
      return fail('transition-rejection', 'response-envelope-mismatch', 'Tabular request protocolVersion must be 1.')
    }
    for (const key of ['requestID', 'sourceGeneration', 'queryRevision', 'expansionRevision', 'columnSchemaRevision'] as const) {
      if (!isNonNegativeSafeInteger(captured[key])) {
        return fail('transition-rejection', 'response-envelope-mismatch', `${key} must be a non-negative safe integer.`)
      }
    }
    const query = tryCreateTabularQuery(captured.query, limits)
    if (!query.ok) return transitionFailure(query)
    if (!Array.isArray(captured.expansion) || captured.expansion.length > limits.maxRows) {
      return fail('resource-rejection', 'row-ceiling-exceeded', 'Request expansion exceeds the row ceiling.')
    }
    const expansion = normalizeIDs(captured.expansion, 'groupID', limits)
    if (!expansion.ok) return expansion
    return ok(Object.freeze({ ...captured, access: access.value, query: query.value, expansion: expansion.value }))
  } catch {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Tabular request properties must be readable.')
  }
}

function validateColumnSchema(
  input: TabularColumnSchema,
  limitsInput?: Partial<TabularLimits>,
): TabularResult<{ readonly schema: TabularColumnSchema; readonly limits: TabularLimits }> {
  if (input === null || typeof input !== 'object') return fail('construction', 'invalid-source', 'Column schema requires a non-negative revision.')
  try {
    const revision = input.revision
    const columns = input.columns
    const headers = input.headers
    if (!isNonNegativeSafeInteger(revision)) return fail('construction', 'invalid-source', 'Column schema requires a non-negative revision.')
    const model = tryCreateTabularModel({
      columns,
      headers,
      ...(limitsInput === undefined ? {} : { limits: limitsInput }),
    })
    if (!model.ok) return model
    return ok(Object.freeze({
      schema: Object.freeze({ revision, columns: model.value.columns, headers: model.value.headers }),
      limits: model.value.limits,
    }))
  } catch {
    return fail('construction', 'invalid-source', 'Column schema properties must be readable.')
  }
}

function normalizeRows(
  input: readonly TabularRow[],
  rowCount: number,
  columns: readonly TabularColumnDefinition[],
  limits: TabularLimits,
): TabularResult<{ readonly rows: readonly TabularResolvedRow[]; readonly indexes: ReadonlyMap<TabularRowID | TabularGroupID, number> }> {
  const columnPaths = columns.map((column) => Object.freeze({
    id: column.id,
    segments: parseCellPath(column.id, limits.maxQueryValueDepth),
  }))
  const indexes = new Map<TabularRowID | TabularGroupID, number>()
  const result: TabularResolvedRow[] = []
  for (let index = 0; index < rowCount; index += 1) {
    try {
      const row = input[index]
      if (row === null || typeof row !== 'object') {
        return fail('transition-rejection', 'response-envelope-mismatch', 'Every response row must be a leaf or group.')
      }
      const kind = row.kind
      if (kind !== 'leaf' && kind !== 'group') {
        return fail('transition-rejection', 'response-envelope-mismatch', 'Every response row must be a leaf or group.')
      }
      const id = row.id
      const cellsInput = row.cells
      const contextOnly = (row as { readonly contextOnly?: unknown }).contextOnly
      if (contextOnly !== undefined && (kind === 'leaf' || typeof contextOnly !== 'boolean')) {
        return fail('transition-rejection', 'response-envelope-mismatch', 'contextOnly requires a group row.', { id })
      }
      const idError = validateID(id, kind === 'leaf' ? 'rowID' : 'groupID', limits)
      if (idError !== null) return { ok: false, error: { ...idError, class: 'transition-rejection' } }
      if (indexes.has(id)) return fail('transition-rejection', 'duplicate-identity', 'Response row identities must be unique.', { id })
      indexes.set(id, result.length)
      let parentGroupID: string | null = null
      let depth = 0
      let expanded = false
      if (kind === 'group') {
        const group = row as Extract<TabularRow, { readonly kind: 'group' }>
        parentGroupID = group.parentGroupID
        depth = group.depth
        expanded = group.expanded
        if (!isNonNegativeSafeInteger(depth) || depth > limits.maxGroupDepth) {
          return fail('resource-rejection', 'group-depth-ceiling-exceeded', 'Response group depth exceeds the configured ceiling.')
        }
      }
      if (cellsInput === null || typeof cellsInput !== 'object' || Array.isArray(cellsInput)) {
        return fail('transition-rejection', 'response-envelope-mismatch', 'Response row cells must be a record.')
      }
      const normalized = normalizeWireValue(cellsInput, limits)
      if (!normalized.ok) return normalized
      const cells = normalized.value as Readonly<Record<string, TabularWireValue>>
      for (const column of columnPaths) {
        if (!hasCellValue(cells, column.id, column.segments)) {
          return fail('transition-rejection', 'response-envelope-mismatch', 'Every response row requires one value for every schema column.', { rowID: id, columnID: column.id })
        }
      }
      result.push(kind === 'leaf'
        ? Object.freeze({ kind, id, cells })
        : Object.freeze({ kind, id, parentGroupID, depth, expanded, cells, ...(contextOnly === undefined ? {} : { contextOnly: contextOnly as boolean }) }))
    } catch {
      return fail('transition-rejection', 'response-envelope-mismatch', 'Response row properties must be readable.')
    }
  }
  return ok(Object.freeze({ rows: Object.freeze(result), indexes }))
}

type CellPathSegment = string | number

function parseCellPath(path: string, maxDepth: number): readonly CellPathSegment[] | null {
  if (path.length === 0) return null
  const segments: CellPathSegment[] = []
  let index = 0
  while (index < path.length) {
    const propertyStart = index
    while (index < path.length && path[index] !== '.' && path[index] !== '[' && path[index] !== ']') index += 1
    if (propertyStart === index) return null
    segments.push(path.slice(propertyStart, index))
    while (path[index] === '[') {
      const end = path.indexOf(']', index + 1)
      if (end < 0) return null
      const value = path.slice(index + 1, end)
      if (!/^\d+$/u.test(value)) return null
      const numeric = Number(value)
      if (!Number.isSafeInteger(numeric)) return null
      segments.push(numeric)
      index = end + 1
    }
    if (index === path.length) break
    if (path[index] !== '.') return null
    index += 1
    if (index === path.length) return null
  }
  if (segments.length > maxDepth) return null
  return Object.freeze(segments)
}

function hasCellValue(
  cells: Readonly<Record<string, TabularWireValue>>,
  columnID: string,
  path: readonly CellPathSegment[] | null,
): boolean {
  if (Object.hasOwn(cells, columnID)) return true
  if (path === null) return false
  let current: TabularWireValue = cells
  for (const segment of path) {
    if (current === null || typeof current !== 'object') return false
    if (Array.isArray(current)) {
      if (typeof segment !== 'number' || !Object.hasOwn(current, segment)) return false
      current = current[segment]!
      continue
    }
    const record = current as Readonly<Record<string, TabularWireValue>>
    if (typeof segment !== 'string' || !Object.hasOwn(record, segment)) return false
    current = record[segment]!
  }
  return true
}

function normalizeWireValue(value: unknown, limits: TabularLimits): TabularResult<TabularWireValue> {
  // A scalar within the ceilings is its own normal form; only structured values need the traversal state.
  if (limits.maxQueryValueNodes >= 1 && limits.maxQueryValueDepth >= 0) {
    if (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return ok(value)
    if (typeof value === 'string' && value.length <= limits.maxQueryValueCodeUnits) return ok(value)
  }
  let nodes = 0
  let codeUnits = 0
  const stack = new WeakSet<object>()
  const visit = (current: unknown, depth: number): TabularResult<TabularWireValue> => {
    nodes += 1
    if (nodes > limits.maxQueryValueNodes) return fail('resource-rejection', 'query-value-node-ceiling-exceeded', 'Wire value exceeds its node ceiling.')
    if (depth > limits.maxQueryValueDepth) return fail('resource-rejection', 'query-value-depth-ceiling-exceeded', 'Wire value exceeds its depth ceiling.')
    if (current === null || typeof current === 'boolean') return ok(current)
    if (typeof current === 'number') return Number.isFinite(current) ? ok(current) : fail('construction', 'invalid-query-value', 'Wire numbers must be finite.')
    if (typeof current === 'string') {
      codeUnits += current.length
      return codeUnits <= limits.maxQueryValueCodeUnits ? ok(current) : fail('resource-rejection', 'query-value-code-unit-ceiling-exceeded', 'Wire value exceeds its code-unit ceiling.')
    }
    if (typeof current !== 'object' || stack.has(current)) return fail('construction', 'invalid-query-value', 'Wire value is outside the JSON-like algebra.')
    stack.add(current)
    if (Array.isArray(current)) {
      if (current.length > limits.maxQueryValueNodes - nodes) {
        stack.delete(current)
        return fail('resource-rejection', 'query-value-node-ceiling-exceeded', 'Wire value exceeds its node ceiling.')
      }
      const output: TabularWireValue[] = []
      for (let index = 0; index < current.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(current, index)
        if (descriptor === undefined) return fail('construction', 'invalid-query-value', 'Sparse wire arrays are invalid.')
        if (!('value' in descriptor)) return fail('construction', 'invalid-query-value', 'Wire arrays cannot contain accessors.')
        const item = visit(descriptor.value, depth + 1)
        if (!item.ok) return item
        output.push(item.value)
      }
      stack.delete(current)
      return ok(Object.freeze(output))
    }
    const prototype = Object.getPrototypeOf(current)
    if ((prototype !== Object.prototype && prototype !== null) || Object.getOwnPropertySymbols(current).length > 0) {
      return fail('construction', 'invalid-query-value', 'Wire records require an ordinary prototype and string keys.')
    }
    const descriptors = Object.getOwnPropertyDescriptors(current)
    const entries: [string, TabularWireValue][] = []
    for (const key of Object.keys(descriptors).sort()) {
      const descriptor = descriptors[key]
      if (descriptor === undefined || !('value' in descriptor)) return fail('construction', 'invalid-query-value', 'Wire records cannot contain accessors.')
      codeUnits += key.length
      if (codeUnits > limits.maxQueryValueCodeUnits) return fail('resource-rejection', 'query-value-code-unit-ceiling-exceeded', 'Wire value exceeds its code-unit ceiling.')
      const item = visit(descriptor.value, depth + 1)
      if (!item.ok) return item
      entries.push([key, item.value])
    }
    stack.delete(current)
    return ok(Object.freeze(Object.fromEntries(entries)) as Readonly<Record<string, TabularWireValue>>)
  }
  return visit(value, 0)
}

function normalizeIDs(
  input: readonly string[],
  label: string,
  limits: TabularLimits,
  ceiling?: number,
): TabularResult<readonly string[]> {
  if (!Array.isArray(input)) return fail('transition-rejection', 'response-envelope-mismatch', `${label} list must be an array.`)
  const length = input.length
  if (!isNonNegativeSafeInteger(length)) return fail('transition-rejection', 'response-envelope-mismatch', `${label} list requires a safe array length.`)
  if (ceiling !== undefined && length > ceiling) {
    return fail('resource-rejection', 'scan-record-ceiling-exceeded', `${label} list exceeds the configured source cardinality ceiling.`, { actual: length, ceiling })
  }
  if (length === 0) return ok(EMPTY_ROW_IDS)
  const ids = new Set<string>()
  const output: string[] = []
  for (let index = 0; index < length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(input, index)
    if (descriptor === undefined || !('value' in descriptor)) {
      return fail('transition-rejection', 'response-envelope-mismatch', `${label} list must contain readable data elements.`)
    }
    const id = descriptor.value
    const error = validateID(id, label, limits)
    if (error !== null) return { ok: false, error: { ...error, class: 'transition-rejection' } }
    if (ids.has(id)) return fail('transition-rejection', 'duplicate-identity', `${label} list must be unique.`, { id })
    ids.add(id)
    output.push(id)
  }
  return ok(Object.freeze(output))
}

function normalizeAccess(access: unknown, limits: TabularLimits): TabularResult<TabularRequestAccess> {
  if (access === null || typeof access !== 'object' || Array.isArray(access)) {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Tabular access kind is invalid.')
  }
  try {
    const value = access as TabularRequestAccess
    const kind = value.kind
    if (kind === 'rows') {
      const rowIDs = value.rowIDs
      if (Array.isArray(rowIDs) && rowIDs.length > limits.maxSelectionIDs) {
        return fail('resource-rejection', 'selection-id-ceiling-exceeded', 'Rows access exceeds the selection identity ceiling.', { actual: rowIDs.length, ceiling: limits.maxSelectionIDs })
      }
      const ids = normalizeIDs(rowIDs, 'rowID', limits)
      return ids.ok ? ok(Object.freeze({ kind, rowIDs: ids.value })) : ids
    }
    if (kind === 'page') {
      const page = value.page
      const itemsPerPage = value.itemsPerPage
      const cursor = value.cursor ?? null
      if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(itemsPerPage) || itemsPerPage < 1) {
        return fail('transition-rejection', 'response-envelope-mismatch', 'Page access requires positive safe page and itemsPerPage values.')
      }
      if (itemsPerPage > limits.maxRows) {
        return fail('resource-rejection', 'row-ceiling-exceeded', 'Page access itemsPerPage exceeds the row ceiling.', { actual: itemsPerPage, ceiling: limits.maxRows })
      }
      if (cursor !== null && (typeof cursor !== 'string' || validateID(cursor, 'cursor', limits) !== null)) {
        return fail('transition-rejection', 'response-envelope-mismatch', 'Page access cursor must be null or a bounded well-formed string.')
      }
      return deriveSafeTabularPageStart(page, itemsPerPage) === null
        ? fail('transition-rejection', 'response-envelope-mismatch', 'Page access requires a safe derived start.')
        : ok(Object.freeze({ kind, page, itemsPerPage, cursor }))
    }
    if (kind === 'window') {
      const start = value.start
      const count = value.count
      const direction = value.direction
      const anchorRowID = value.anchorRowID
      if (!isNonNegativeSafeInteger(start) || !isNonNegativeSafeInteger(count) || start > Number.MAX_SAFE_INTEGER - count) {
        return fail('transition-rejection', 'response-envelope-mismatch', 'Window access requires a safe non-negative range.')
      }
      if (count > limits.maxRows) {
        return fail('resource-rejection', 'row-ceiling-exceeded', 'Window access count exceeds the row ceiling.', { actual: count, ceiling: limits.maxRows })
      }
      if ((direction !== undefined && direction !== 'before' && direction !== 'after')
        || (anchorRowID !== undefined && validateID(anchorRowID, 'anchorRowID', limits) !== null)) {
        return fail('transition-rejection', 'response-envelope-mismatch', 'Window access direction must be before or after and its anchor a valid row ID.')
      }
      return ok(Object.freeze({
        kind,
        start,
        count,
        ...(direction === undefined ? {} : { direction }),
        ...(anchorRowID === undefined ? {} : { anchorRowID }),
      }))
    }
  } catch {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Tabular access properties must be readable.')
  }
  return fail('transition-rejection', 'response-envelope-mismatch', 'Tabular access kind is invalid.')
}

function validateCount(count: unknown, label: string): TabularResult<TabularCount> {
  if (count === null || typeof count !== 'object' || Array.isArray(count)) {
    return fail('transition-rejection', 'response-envelope-mismatch', `${label} must be a known non-negative safe count or unknown.`)
  }
  try {
    const value = count as TabularCount
    const kind = value.kind
    if (kind === 'unknown') return ok(Object.freeze({ kind }))
    if (kind === 'known') {
      const numeric = value.value
      if (isNonNegativeSafeInteger(numeric)) return ok(Object.freeze({ kind, value: numeric }))
    }
  } catch {
    return fail('transition-rejection', 'response-envelope-mismatch', `${label} properties must be readable.`)
  }
  return fail('transition-rejection', 'response-envelope-mismatch', `${label} must be a known non-negative safe count or unknown.`)
}

function validateResponseCrossInvariants(
  request: TabularRequest & { readonly access: TabularAccessRange },
  rows: readonly TabularResolvedRow[],
  removedRowIDs: readonly string[],
  matchingLeafCount: TabularCount,
  visibleRowCount: TabularCount,
): TabularResult<never> | null {
  const rowIDs = new Set(rows.map((row) => row.id))
  const overlap = removedRowIDs.find((id) => rowIDs.has(id))
  if (overlap !== undefined) {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Returned and removed row identities must be disjoint.', { rowID: overlap })
  }
  const start = request.access.kind === 'page'
    ? deriveSafeTabularPageStart(request.access.page, request.access.itemsPerPage)
    : request.access.start
  const capacity = request.access.kind === 'page' ? request.access.itemsPerPage : request.access.count
  if (start === null) return fail('transition-rejection', 'response-envelope-mismatch', 'Returned rows exceed the requested access range.')
  let contextCount = 0
  let contextParent: TabularGroupID | null = null
  let observable = false
  let leafCount = 0
  for (const row of rows) {
    if ((row as { readonly contextOnly?: boolean }).contextOnly === true) {
      if (observable || contextCount >= start || contextCount >= request.query.groups.length
        || (row as Extract<TabularResolvedRow, { readonly kind: 'group' }>).depth !== contextCount
        || (row as Extract<TabularResolvedRow, { readonly kind: 'group' }>).parentGroupID !== contextParent) {
        return fail('transition-rejection', 'response-envelope-mismatch', 'Invalid context-only ancestry.')
      }
      contextParent = row.id
      contextCount += 1
      continue
    }
    if (!observable && contextCount > 0 && row.kind === 'group'
      && (row.depth !== contextCount || row.parentGroupID !== contextParent)) {
      return fail('transition-rejection', 'response-envelope-mismatch', 'Invalid context-only ancestry.')
    }
    observable = true
    if (row.kind === 'leaf') leafCount += 1
  }
  const observableLength = rows.length - contextCount
  // The rows of a page decide about a count that was taken at another moment, as Core's rule for pages has it.
  const counted = request.access.kind === 'window'
  if (matchingLeafCount.kind === 'known' && leafCount > matchingLeafCount.value && (counted || !sameCount(matchingLeafCount, visibleRowCount))) {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Returned leaf rows exceed the matching leaf count.', {
      returnedLeafRows: leafCount,
      matchingLeafCount: matchingLeafCount.value,
    })
  }
  if (counted && visibleRowCount.kind === 'known' && observableLength > visibleRowCount.value) {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Returned visible rows exceed the visible row count.', {
      returnedVisibleRows: observableLength,
      visibleRowCount: visibleRowCount.value,
    })
  }
  if (observableLength > capacity) {
    return fail('transition-rejection', 'response-envelope-mismatch', 'Returned rows exceed the requested access range.')
  }
  if (counted && visibleRowCount.kind === 'known') {
    // A window past the end holds no row, which tells the table to leave it.
    const expected = Math.max(0, Math.min(capacity, visibleRowCount.value - start))
    if (observableLength !== expected) {
      return fail('transition-rejection', 'response-envelope-mismatch', 'Returned rows do not fill the requested range within the known visible count.', {
        start,
        capacity,
        expected,
        actual: observableLength,
        visibleRowCount: visibleRowCount.value,
      })
    }
  }
  return null
}

function sameAccess(left: TabularAccessRange, right: TabularRequestAccess): boolean {
  return left.kind === 'page'
    ? right.kind === 'page' && left.page === right.page && left.itemsPerPage === right.itemsPerPage && left.cursor === right.cursor
    : right.kind === 'window' && left.start === right.start && left.count === right.count
      && left.direction === right.direction && left.anchorRowID === right.anchorRowID
}

function isNonNegativeSafeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0
}

function getOwnPolicy<Policy>(registry: Readonly<Record<string, Policy>> | undefined, key: string): Policy | undefined {
  return registry !== undefined && Object.hasOwn(registry, key) ? registry[key] : undefined
}

function policyFailure<T>(policy: string, error: unknown): TabularResult<T> {
  return fail('transition-rejection', 'source-policy-failed', 'Client source policy threw.', {
    policy,
    message: error instanceof Error ? error.message : String(error),
  })
}

function transitionFailure<T>(result: TabularResult<T>): TabularResult<never> {
  if (result.ok) throw new Error('Expected a failed result.')
  return fail('transition-rejection', result.error.code, result.error.message, result.error.details)
}

export type {
  TabularAbortSignal,
  TabularAccessRange,
  TabularAccessorPolicy,
  TabularAggregationPolicy,
  TabularClientPolicies,
  TabularClientSourceOptions,
  TabularColumnSchema,
  TabularComparisonPolicy,
  TabularCount,
  TabularGroupingPolicy,
  TabularGroupingValue,
  TabularPageInfo,
  TabularPivotPolicy,
  TabularPivotValue,
  TabularPredicatePolicy,
  TabularRequest,
  TabularRequestAccess,
  TabularResolvedRow,
  TabularResolver,
  TabularRowsAccess,
  TabularSelectionTarget,
  TabularSource,
  TabularView,
  TabularViewResponse,
} from '../tabular.contracts.js'
