import { applyPageAnswer, EMPTY_PAGE_TRAIL, getPageCursor, getPageRequest, getPageSourcePagination, type PagePosition } from '@sectile/core/page-source'
import { fail, ok } from '../foundation.js'
import { pageAnswerOf } from '../model/access.js'
import { getTabularCellValue } from '../model/cell-values.js'
import { projectTabularColumnPartitions } from '../model/columns.js'
import type {
  TabularAbortSignal,
  TabularCellAddress,
  TabularColumnDefinition,
  TabularColumnID,
  TabularErrorCode,
  TabularLeafRow,
  TabularRequest,
  TabularRequestAccess,
  TabularResolver,
  TabularResult,
  TabularRow,
  TabularRowID,
  TabularSnapshot,
  TabularState,
  TabularView,
  TabularViewResponse,
  TabularWireValue,
} from '../tabular.contracts.js'

export type TabularExportScope = 'view' | 'selection' | 'all-matching'

export interface TabularExportColumn {
  readonly id: TabularColumnID
  readonly label: string
}

/** One exported row: its identity and its values, aligned with the columns `begin` received. */
export interface TabularExportRow {
  readonly rowID: TabularRowID
  readonly values: readonly TabularWireValue[]
}

/**
 * Where an export goes. `begin` comes once, then `write` once per chunk with at most `chunkSize` rows, then `end`,
 * whose value is the export's result. `abort` runs instead of `end` when the export stops early, so an adapter
 * can release what it opened. The export waits for each call, so a slow sink slows the export instead of
 * filling memory.
 */
export interface TabularExportAdapter<Out> {
  begin(columns: readonly TabularExportColumn[], scope: TabularExportScope): void | Promise<void>
  write(rows: readonly TabularExportRow[]): void | Promise<void>
  end(): Out | Promise<Out>
  abort?(reason: unknown): void | Promise<void>
}

export interface TabularExportOptions {
  /** `view` the rows the table shows, `selection` the selected rows, `all-matching` every row the query matches. Defaults to `view`. */
  readonly scope?: TabularExportScope
  /** Rows read and written at a time. Defaults to 500. */
  readonly chunkSize?: number
  readonly signal?: TabularAbortSignal
  /**
   * Answers the requests the export makes itself: `chunkSize` rows at a time for `all-matching`, by pages for a
   * table of pages (each with the cursor of the one before) and by windows for a windowed one, and the selected
   * rows that are not loaded by `rows` access. Needed by those two only.
   */
  readonly resolve?: TabularResolver
  /** Turns a value into the one written, for dates, units and the like. Called once per cell, so it allocates one address per cell. */
  readonly format?: (value: TabularWireValue, cell: TabularCellAddress) => TabularWireValue
  /** The columns to write, in this order. Defaults to the visible columns in table order. */
  readonly columns?: readonly TabularColumnID[]
  /** The most rows to write; more fails with `row-ceiling-exceeded`. Defaults to 1,000,000. */
  readonly maxRows?: number
}

/** What an export needs of a controller: its snapshot, bare or inside a profile snapshot. */
export interface TabularExportController {
  getSnapshot(): TabularSnapshot | { readonly tabular: TabularSnapshot }
}

export const TABULAR_EXPORT_DEFAULT_CHUNK_SIZE = 500
export const TABULAR_EXPORT_DEFAULT_MAX_ROWS = 1_000_000
const MAX_CHUNK_SIZE = 100_000

/** Stops an export with an error the caller reads from the result. */
class ExportStop {
  public readonly code: TabularErrorCode
  public readonly message: string
  public readonly details: Readonly<Record<string, unknown>> | undefined
  public constructor(code: TabularErrorCode, message: string, details?: Readonly<Record<string, unknown>>) {
    this.code = code
    this.message = message
    this.details = details
  }
}

const NEVER_ABORTED: TabularAbortSignal = Object.freeze({
  aborted: false,
  throwIfAborted(): void {},
  addEventListener(): void {},
  removeEventListener(): void {},
})

function invalidOptions(message: string, details?: Readonly<Record<string, unknown>>): TabularResult<never> {
  return fail('transition-rejection', 'invalid-interchange-options', message, details)
}

function isLeaf(row: { readonly kind: string }): row is TabularLeafRow {
  return row.kind === 'leaf'
}

function visibleColumnIDs(state: TabularState): readonly TabularColumnID[] {
  const { start, center, end } = projectTabularColumnPartitions(state.columnState)
  return [...start, ...center, ...end]
}

function resolveColumns(state: TabularState, view: TabularView, requested: readonly TabularColumnID[] | undefined): TabularResult<readonly TabularExportColumn[]> {
  const definitions = new Map<TabularColumnID, TabularColumnDefinition>()
  for (const column of view.columnSchema.columns) definitions.set(column.id, column)
  const ids = requested ?? visibleColumnIDs(state)
  const columns: TabularExportColumn[] = []
  const seen = new Set<TabularColumnID>()
  for (const id of ids) {
    const definition = definitions.get(id)
    if (definition === undefined || seen.has(id)) return invalidOptions('An export column must be a column of the table, named once.', { columnID: id })
    seen.add(id)
    columns.push(Object.freeze({ id, label: definition.label ?? id }))
  }
  return ok(Object.freeze(columns))
}

interface ExportContext {
  readonly state: TabularState
  readonly view: TabularView
  readonly chunkSize: number
  readonly resolve: TabularResolver | undefined
  readonly signal: TabularAbortSignal
  requestID: number
}

async function answer(context: ExportContext, access: TabularRequestAccess): Promise<TabularViewResponse> {
  const { state, resolve } = context
  if (resolve === undefined) throw new ExportStop('invalid-interchange-options', 'This export reads rows the table has not loaded, so it needs a resolve option.')
  context.requestID += 1
  const request: TabularRequest = {
    protocolVersion: 1,
    requestID: context.requestID,
    sourceGeneration: state.sourceGeneration,
    queryRevision: state.queryRevision,
    expansionRevision: state.expansionRevision,
    query: state.query,
    expansion: state.expansion,
    access,
    columnSchemaRevision: state.columnSchemaRevision,
  }
  const response = await resolve(request, { signal: context.signal })
  if (context.signal.aborted) throw new ExportStop('interchange-aborted', 'The export was aborted.', { reason: context.signal.reason })
  if (
    response.requestID !== request.requestID
    || response.sourceGeneration !== request.sourceGeneration
    || response.queryRevision !== request.queryRevision
    || response.access.kind !== access.kind
  ) {
    throw new ExportStop('interchange-failed', 'The resolver answered a different request than the export asked.')
  }
  return response
}

async function* viewChunks(context: ExportContext): AsyncGenerator<readonly TabularLeafRow[]> {
  let chunk: TabularLeafRow[] = []
  for (const row of context.view.rows) {
    if (!isLeaf(row)) continue
    chunk.push(row)
    if (chunk.length === context.chunkSize) { yield chunk; chunk = [] }
  }
  if (chunk.length > 0) yield chunk
}

async function* selectedChunks(context: ExportContext, rowIDs: readonly TabularRowID[]): AsyncGenerator<readonly TabularLeafRow[]> {
  if (rowIDs.length === 0) return
  const loaded = new Map<TabularRowID, TabularLeafRow>()
  for (const row of context.view.rows) if (isLeaf(row)) loaded.set(row.id, row)
  for (let start = 0; start < rowIDs.length; start += context.chunkSize) {
    const slice = rowIDs.slice(start, start + context.chunkSize)
    const missing = slice.filter((id) => !loaded.has(id))
    let fetched: Map<TabularRowID, TabularLeafRow> | null = null
    if (missing.length > 0) {
      const response = await answer(context, { kind: 'rows', rowIDs: missing })
      fetched = new Map()
      for (const row of response.rows) if (isLeaf(row)) fetched.set(row.id, row)
    }
    const chunk: TabularLeafRow[] = []
    for (const id of slice) {
      const row = loaded.get(id) ?? fetched?.get(id)
      if (row !== undefined) chunk.push(row)
    }
    if (chunk.length > 0) yield chunk
  }
}

function incomplete(details: Readonly<Record<string, unknown>>): ExportStop {
  return new ExportStop('interchange-failed', 'The source ended before the rows that it counts, as one does that answers fewer rows than the export asks for.', details)
}

/** Asks the way the table asks, so a source that answers only pages can be exported as well as one that answers windows. */
async function* matchingChunks(context: ExportContext, excluded: ReadonlySet<TabularRowID> | null): AsyncGenerator<readonly TabularLeafRow[]> {
  const { chunkSize } = context
  const leavesOf = (rows: readonly TabularRow[]): readonly TabularLeafRow[] =>
    rows.filter((row): row is TabularLeafRow => isLeaf(row) && (excluded === null || !excluded.has(row.id)))
  if (context.state.accessState.kind === 'page') {
    let position: PagePosition = { page: 1, itemsPerPage: chunkSize, total: null, trail: EMPTY_PAGE_TRAIL }
    let written = 0
    let fewest = 0
    for (;;) {
      const { page, cursor } = getPageRequest(position)
      const response = await answer(context, { kind: 'page', page, itemsPerPage: chunkSize, cursor })
      const told = pageAnswerOf(response)
      const read = applyPageAnswer(position, told)
      if (!read.ok) throw new ExportStop('interchange-failed', read.error.message, { page, ...read.error.details })
      const { redirected } = read.value
      // An empty page past the end leads back and ends the export. A page with rows leads back when the source names
      // cursors that the pages before it lacked, and those rows and all after them would be missing.
      if (redirected && told.count > 0) {
        throw new ExportStop('interchange-failed', 'The source named a cursor for the first time after page 1, so its pages cannot be read in order.', { page })
      }
      const leaves = redirected ? [] : leavesOf(response.rows)
      if (leaves.length > 0) yield leaves
      if (!redirected) written += told.count
      if (told.total !== undefined) fewest = page === 1 ? told.total : Math.min(fewest, told.total)
      position = read.value.position
      if (redirected || page >= getPageSourcePagination(position).pageCount) {
        // Rows may come and go while the pages are read, so only the smallest total is a promise.
        if (written < fewest) throw incomplete({ rows: written, total: fewest })
        return
      }
      const next = getPageCursor(position.trail, page + 1)
      // Page numbers count full pages, so rows would be left out silently past a short one. A cursor names its place itself.
      if (next === null ? response.rows.length < chunkSize : next === cursor) {
        throw new ExportStop('interchange-failed', 'The source answered a page with fewer rows than the export asked for although more follow.', { page, itemsPerPage: chunkSize, rows: response.rows.length })
      }
      position = { ...position, page: page + 1 }
    }
  }
  let read = 0
  let total: number | null = null
  for (;;) {
    const response = await answer(context, { kind: 'window', start: read, count: chunkSize })
    const got = response.rows.length
    const leaves = leavesOf(response.rows)
    if (leaves.length > 0) yield leaves
    read += got
    if (response.visibleRowCount.kind === 'known') total = response.visibleRowCount.value
    if (got === 0 && total !== null && read < total) throw incomplete({ rows: read, total })
    if (got === 0 || !(total === null ? response.pageInfo?.hasNextPage ?? got === chunkSize : read < total)) return
  }
}

function toExportRows(
  chunk: readonly TabularLeafRow[],
  columns: readonly TabularExportColumn[],
  format: TabularExportOptions['format'],
): readonly TabularExportRow[] {
  const rows = new Array<TabularExportRow>(chunk.length)
  for (let index = 0; index < chunk.length; index += 1) {
    const row = chunk[index]!
    const values = new Array<TabularWireValue>(columns.length)
    for (let column = 0; column < columns.length; column += 1) {
      const id = columns[column]!.id
      const value = getTabularCellValue(row.cells, id)
      values[column] = format === undefined ? value : format(value, { rowID: row.id, columnID: id })
    }
    rows[index] = { rowID: row.id, values }
  }
  return rows
}

/**
 * Writes the rows of a table to an adapter a chunk at a time.
 *
 * `view` writes the loaded rows, `selection` the selected rows (explicit IDs are read from the view where loaded
 * and by `rows` access where not; an all-matching selection streams the matching rows without the excluded ones),
 * and `all-matching` streams every matching row in pages or windows, as the table itself reads them. The last two
 * need a `resolve` option, and refuse a grouped query, which answers group rows and only the leaves of expanded
 * groups. A group row is never written.
 * The export never changes the controller or its query, and only one chunk is held at a time, so memory is the
 * chunk, not the table. Cost: O(rows x columns) with one resolver call per `chunkSize` rows.
 *
 * It fails with `invalid-interchange-options` for bad options, `interchange-aborted` when the signal aborts,
 * `row-ceiling-exceeded` past `maxRows`, and `interchange-failed` when the resolver or the adapter throws, or the
 * resolver answers another request or a short page that is not the last. The adapter's `abort` runs for every failure after `begin`.
 */
export async function exportTabular<Out>(
  controller: TabularExportController,
  adapter: TabularExportAdapter<Out>,
  options?: TabularExportOptions,
): Promise<TabularResult<Out>> {
  const scope = options?.scope ?? 'view'
  const chunkSize = options?.chunkSize ?? TABULAR_EXPORT_DEFAULT_CHUNK_SIZE
  const maxRows = options?.maxRows ?? TABULAR_EXPORT_DEFAULT_MAX_ROWS
  if (scope !== 'view' && scope !== 'selection' && scope !== 'all-matching') return invalidOptions('The export scope must be view, selection or all-matching.')
  if (!Number.isSafeInteger(chunkSize) || chunkSize < 1 || chunkSize > MAX_CHUNK_SIZE) return invalidOptions('chunkSize must be an integer from 1 to 100,000.', { chunkSize })
  if (!Number.isSafeInteger(maxRows) || maxRows < 1) return invalidOptions('maxRows must be a positive integer.', { maxRows })
  const signal = options?.signal ?? NEVER_ABORTED
  const raw = controller.getSnapshot()
  const state = ('tabular' in raw ? raw.tabular : raw).state
  if (state.acceptedViewState.kind === 'none') return fail('transition-rejection', 'interchange-failed', 'There is no accepted view to export.')
  const view = state.acceptedViewState.view
  const selection = state.rowSelection
  const streams = scope === 'all-matching' || (scope === 'selection' && selection.kind === 'all-matching')
  if (streams && state.query.groups.length > 0) return invalidOptions('A grouped query cannot be exported by scope all-matching; export the view or ungroup the query.')
  if (streams && options?.resolve === undefined) return invalidOptions('This export reads every matching row, so it needs a resolve option.')
  if (scope === 'selection' && selection.kind === 'all-matching' && selection.sourceGeneration !== state.sourceGeneration) {
    return fail('transition-rejection', 'interchange-failed', 'The selection belongs to another source generation.')
  }
  const columns = resolveColumns(state, view, options?.columns)
  if (!columns.ok) return columns
  if (signal.aborted) return fail('transition-rejection', 'interchange-aborted', 'The export was aborted.', { reason: signal.reason })

  const context: ExportContext = { state, view, chunkSize, resolve: options?.resolve, signal, requestID: state.requestRevision }
  let chunks: AsyncGenerator<readonly TabularLeafRow[]>
  if (scope === 'view') chunks = viewChunks(context)
  else if (scope === 'all-matching') chunks = matchingChunks(context, null)
  else if (selection.kind === 'explicit-rows') chunks = selectedChunks(context, selection.rowIDs)
  else chunks = matchingChunks(context, new Set(selection.excludedRowIDs))

  let begun = false
  try {
    await adapter.begin(columns.value, scope)
    begun = true
    let written = 0
    for await (const chunk of chunks) {
      if (signal.aborted) throw new ExportStop('interchange-aborted', 'The export was aborted.', { reason: signal.reason })
      written += chunk.length
      if (written > maxRows) throw new ExportStop('row-ceiling-exceeded', 'The export holds more rows than maxRows allows.', { actual: written, ceiling: maxRows })
      await adapter.write(toExportRows(chunk, columns.value, options?.format))
    }
    if (signal.aborted) throw new ExportStop('interchange-aborted', 'The export was aborted.', { reason: signal.reason })
    return ok(await adapter.end())
  } catch (error) {
    if (begun) {
      try { await adapter.abort?.(error) }
      catch { /* the first failure is the one reported */ }
    }
    if (error instanceof ExportStop) {
      const kind = error.code === 'row-ceiling-exceeded' ? 'resource-rejection' : 'transition-rejection'
      return fail(kind, error.code, error.message, error.details)
    }
    return fail('transition-rejection', signal.aborted ? 'interchange-aborted' : 'interchange-failed', signal.aborted ? 'The export was aborted.' : 'The resolver or the adapter failed.', { cause: error })
  }
}
