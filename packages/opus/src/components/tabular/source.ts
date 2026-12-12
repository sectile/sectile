import type {
  TabularColumnSchema,
  TabularRequest,
  TabularRow,
  TabularViewResponse,
} from '@sectile/tabular'
import { createInitialTabularViewResponse, createTabularViewResponse, type TabularResponseInput } from '@sectile/tabular/source'
import type { DataSource } from '../headless/data-source.contracts'

export type TabularSourceResult<Row extends TabularRow = TabularRow> = Omit<TabularResponseInput<Row>, 'columns' | 'headers'>

export interface TabularSourceOptions<Row extends TabularRow = TabularRow> {
  readonly columns: TabularColumnSchema['columns']
  readonly headers?: TabularColumnSchema['headers']
  readonly source: DataSource<TabularRequest, TabularSourceResult<Row>>
}

type SourceColumns = Pick<TabularSourceOptions, 'columns' | 'headers'>

export interface InitialTabularViewOptions<Row extends TabularRow = TabularRow> {
  readonly access: TabularRequest['access']
  readonly schema: SourceColumns
  readonly result: TabularSourceResult<Row>
}

/** Build the response to the controller's first request from an already available projection. */
export function createInitialTabularView<Row extends TabularRow>({ access, schema, result }: InitialTabularViewOptions<Row>): TabularViewResponse<Row> {
  return createInitialTabularViewResponse(access, { ...schema, ...result })
}

export function createUITabularSource<Row extends TabularRow>({ columns, headers = [], source }: TabularSourceOptions<Row>) {
  return (request: TabularRequest, context: { readonly signal: AbortSignal }) => {
    const result = source.read(request, context)
    return isThenable(result) ? Promise.resolve(result).then(result => createTabularViewResponse(request, { columns, headers, ...result }))
      : createTabularViewResponse(request, { columns, headers, ...result })
  }
}

/** Only a callable `then` makes a source result a promise; a result object that merely carries a `then` key is data. */
function isThenable<Value>(result: Value | PromiseLike<Value>): result is PromiseLike<Value> {
  return typeof (result as { readonly then?: unknown } | null)?.then === 'function'
}
