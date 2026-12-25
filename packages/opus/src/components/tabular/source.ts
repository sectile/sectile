import type {
  TabularAnswer,
  TabularClientSourceOptions,
  TabularColumnSchema,
  TabularPlainRow,
  TabularRequest,
  TabularRow,
  TabularViewResponse,
} from '@sectile/tabular'
import {
  createClientTabularSource,
  createInitialTabularViewResponse,
  createTabularViewResponse,
  resolveClientTabularRequest,
} from '@sectile/tabular/source'
import type { DataSource } from '@sectile/vue/data-source'
import { EMPTY_QUERY } from './table-data'

/** What a source answers: its rows, plain or as Tabular rows, and what it knows about the others. */
export type TabularSourceResult<Row extends TabularRow = TabularRow> = TabularAnswer<Row | TabularPlainRow>

export interface TabularSourceOptions<Row extends TabularRow = TabularRow> {
  readonly columns: TabularColumnSchema['columns']
  readonly headers?: TabularColumnSchema['headers']
  readonly source: DataSource<TabularRequest, TabularSourceResult<Row>>
}

type SourceColumns = Pick<TabularSourceOptions, 'columns' | 'headers'>

/** What a view shows: a page or a window. A `rows` request is an export's and never builds a view. */
type ViewAccess = Exclude<TabularRequest['access'], { readonly kind: 'rows' }>

export interface InitialTabularViewOptions<Row extends TabularRow = TabularRow> {
  readonly access: ViewAccess
  readonly schema: SourceColumns
  readonly result: TabularSourceResult<Row>
}

/** Build the response to the controller's first request from an already available projection. */
export function createInitialTabularView<Row extends TabularRow>({ access, schema, result }: InitialTabularViewOptions<Row>): TabularViewResponse<Row> {
  return createInitialTabularViewResponse(access, { ...schema, ...result })
}

/** Answers a request with what a source read, at once where the rows are here. The columns are those of the moment the rows arrive. */
export function answerTabularRequest<Row extends TabularRow>(
  request: TabularRequest, result: TabularSourceResult<Row> | PromiseLike<TabularSourceResult<Row>>, schema: () => SourceColumns,
): TabularViewResponse<Row> | Promise<TabularViewResponse<Row>> {
  const respond = (answer: TabularSourceResult<Row>) => createTabularViewResponse<Row>(request, { ...schema(), ...answer })
  return isThenable(result) ? Promise.resolve(result).then(respond) : respond(result)
}

/**
 * A resolver that answers with the declared columns and the rows `source` reads. It names those columns as its
 * `columnSchema`, so a table can start with a filter, a sort or a column state and still reads its first rows itself.
 */
export function createUITabularSource<Row extends TabularRow>({ columns, headers = [], source }: TabularSourceOptions<Row>) {
  const schema = { columns, headers }
  const resolve = (request: TabularRequest, context: { readonly signal: AbortSignal }) => answerTabularRequest<Row>(request, source.read(request, context), () => schema)
  return Object.assign(resolve, { columnSchema: schema })
}

/**
 * A resolver over records already in memory. It sorts, filters, groups, aggregates and pages them, and it
 * answers each request with the matching rows; hand it to `useDataTable`, `useDataGrid` or `useDataTreeGrid`
 * as the `source`. Grouping and aggregation run in Tabular from the policies you pass, never in Opus.
 */
export function createClientTabularResolver<Record>(options: TabularClientSourceOptions<Record>) {
  const source = createClientTabularSource(options)
  const resolve = (request: TabularRequest): TabularViewResponse => {
    const result = resolveClientTabularRequest(source, request)
    if (!result.ok) throw new Error(`Tabular source: ${result.error.code}`)
    return { ...result.value, viewRevision: request.requestID }
  }
  return Object.assign(resolve, {
    columnSchema: options.columnSchema,
    /** The response to a new controller's first request, for its `initialView`. A table that has it renders its rows at once. */
    initialView: ({ access, query, expansion }: TabularClientInitialViewInput): TabularViewResponse => resolve({
      protocolVersion: 1, requestID: 1, sourceGeneration: 0, queryRevision: 0, expansionRevision: 0, columnSchemaRevision: 0,
      access, query: query ?? EMPTY_QUERY, expansion: expansion ?? [],
    }),
  })
}

export interface TabularClientInitialViewInput {
  readonly access: ViewAccess
  /** The controller's `defaultQuery`; omit it for an unsorted, ungrouped start. */
  readonly query?: TabularRequest['query']
  /** The controller's `defaultExpansion`. */
  readonly expansion?: TabularRequest['expansion']
}

/** Only a callable `then` makes a source result a promise; a result object that merely carries a `then` key is data. */
function isThenable<Value>(result: Value | PromiseLike<Value>): result is PromiseLike<Value> {
  return typeof (result as { readonly then?: unknown } | null)?.then === 'function'
}
