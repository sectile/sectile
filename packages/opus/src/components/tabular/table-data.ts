import type { TabularCellRecord, TabularColumnDefinition, TabularQuery, TabularResolver, TabularViewResponse } from '@sectile/tabular'
import type { ColumnID, TableColumn, TableRow, WireCells } from './table-columns'

/**
 * The columns of a table and the way to its rows, for the `data` of every finished table and grid. `createTableData`
 * makes it from rows the application holds, and `createRemoteTableData` from a server that is asked for one page at a
 * time. A table brings only the code of the way it is given.
 */
export interface TableData<Cells extends WireCells<Cells> = TabularCellRecord, ID extends string = ColumnID<Cells>> {
  readonly columns: readonly TableColumn<ID>[]
  /** How a table reaches the rows; the two functions set it. A mounted table keeps the way it started with. */
  readonly connectRows: (context: TableRowsContext) => TableRows<Cells>
}

/** What a way to the rows is given by the table that shows them. */
export interface TableRowsContext {
  /** The data as the table has it now. It is of the kind that made the way. */
  readonly data: () => object
  readonly columns: () => readonly TabularColumnDefinition[]
  readonly columnIDs: () => readonly string[]
  /** The filters and sort rules the table starts with. */
  readonly query: TabularQuery
  readonly pageSize: number
}

/** The rows as a table asks for them. */
export interface TableRows<Cells extends WireCells<Cells>> {
  /** Answers each view the table asks for, and each request of an export. */
  readonly resolve: TabularResolver<AbortSignal>
  /** The first view, for rows that can be shown at once. */
  readonly initialView?: TabularViewResponse | undefined
  /** Every row, where all of them are here; without it a table knows the rows it shows. */
  readonly all?: {
    /** The row of an id, or undefined for one that is gone. */
    readonly row: (id: string) => TableRow<Cells> | undefined
    /** The ids of the rows the query matches, in its order. */
    readonly matchingIDs: () => readonly string[]
  } | undefined
  /** Whether rows can be read by their ids, which an export of selected rows on other pages needs. */
  readonly canReadByID: () => boolean
  /** How many rows an export reads at a time. */
  readonly exportPageSize?: (() => number | undefined) | undefined
  /** Forgets what was derived from the rows, before they are read again. */
  readonly refresh?: (() => void) | undefined
  /** Follows the data for as long as the table exists. */
  readonly follow: (view: { reload(): void; replaceResolver(resolver: TabularResolver<AbortSignal>): void }) => void
}

export const EMPTY_QUERY: TabularQuery = Object.freeze({
  sort: Object.freeze([]), filters: Object.freeze([]), groups: Object.freeze([]), aggregates: Object.freeze([]), pivots: Object.freeze([]),
})
