import type { TabularAnswer, TabularCellRecord, TabularPlainRow, TabularRequest } from '@sectile/tabular'
import type { DataSource } from '@sectile/vue/data-source'
import { watch } from 'vue'
import { answerTabularRequest } from './source'
import type { ColumnID, TableColumn, TableRow, WireCells } from './table-columns'
import type { TableData, TableRows, TableRowsContext } from './table-data'

/** What a table asks its server for: one page of the rows that `query` filters and sorts. */
export type RemoteTableRequest = TabularRequest & { readonly access: Extract<TabularRequest['access'], { readonly kind: 'page' }> }

/**
 * One page of rows, and what the server knows about the others: a `total`, a `nextCursor` or `hasNextPage`. Without
 * any of it no page follows.
 */
export type RemoteTableAnswer<Cells extends WireCells<Cells> = TabularCellRecord> = TabularAnswer<TabularPlainRow<Cells>>

export interface RemoteTableDataOptions<Cells extends WireCells<Cells> = TabularCellRecord, ID extends string = ColumnID<Cells>> {
  readonly columns: readonly TableColumn<ID>[]
  /**
   * Reads one page. A table asks once it is mounted, and again for each filter, sort rule and page; the signal aborts
   * when a newer request takes over. Another source object is another list, which starts at its first page.
   */
  readonly source: DataSource<RemoteTableRequest, RemoteTableAnswer<Cells>>
  /** Reads rows by their ids. With it an export can write the selected rows that are on other pages. */
  readonly readRows?: ((rowIDs: readonly string[], context: { readonly signal: AbortSignal }) => readonly TableRow<Cells>[] | Promise<readonly TableRow<Cells>[]>) | undefined
  /** How many rows an export asks for at a time; defaults to 500. Give the most a server answers at once. */
  readonly exportPageSize?: number | undefined
}

/** Rows that a server keeps, with their columns. */
export interface RemoteTableData<Cells extends WireCells<Cells> = TabularCellRecord, ID extends string = ColumnID<Cells>>
  extends TableData<Cells, ID>, RemoteTableDataOptions<Cells, ID> {
  readonly columns: readonly TableColumn<ID>[]
}

/**
 * The data of a table whose rows stay on a server. The server filters, sorts and pages them, and the table keeps the
 * page, the cursors, the wait and the failures.
 */
export function createRemoteTableData<
  const Cells extends WireCells<Cells> = TabularCellRecord,
  const ID extends ColumnID<NoInfer<Cells>> = ColumnID<Cells>,
>({ columns, source, readRows, exportPageSize }: RemoteTableDataOptions<Cells, ID>): RemoteTableData<Cells, ID> {
  return { columns, source, readRows, exportPageSize, connectRows: connectRemoteRows<Cells> }
}

function connectRemoteRows<Cells extends WireCells<Cells>>({ data, columns, columnIDs }: TableRowsContext): TableRows<Cells> {
  const remote = () => data() as RemoteTableData<Cells>
  const schema = () => ({ columns: columns(), headers: [] })
  function read(request: TabularRequest, context: { readonly signal: AbortSignal }) {
    const { access } = request
    if (access.kind !== 'rows') return answerTabularRequest(request, remote().source.read(request as RemoteTableRequest, context), schema)
    const rows = remote().readRows?.(access.rowIDs, context)
    if (rows === undefined) throw new TypeError('Rows of other pages can be exported only from table data with `readRows`.')
    return Promise.resolve(rows).then(rows => answerTabularRequest(request, { rows }, schema))
  }
  const resolve = Object.assign(read, { columnSchema: schema() })
  return {
    resolve,
    canReadByID: () => remote().readRows !== undefined,
    exportPageSize: () => remote().exportPageSize,
    follow(view) {
      watch(columnIDs, () => { view.reload() })
      watch(() => remote().source, () => { view.replaceResolver(resolve) })
    },
  }
}
