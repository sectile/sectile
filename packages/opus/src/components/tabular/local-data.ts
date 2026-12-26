import type { TabularCellRecord, TabularRequest, TabularViewResponse } from '@sectile/tabular'
import { getTabularCellValue } from '@sectile/tabular/model'
import { createTabularComparators, createTabularPredicates } from '@sectile/tabular/policies'
import { createClientTabularSource } from '@sectile/tabular/source'
import { computed, ref, watch } from 'vue'
import { stableIDs, type ColumnID, type TableColumn, type TableRow, type WireCells } from './table-columns'
import type { TableData, TableRows, TableRowsContext } from './table-data'

/** Rows the application holds, with their columns. */
export interface LocalTableData<Cells extends WireCells<Cells> = TabularCellRecord, ID extends string = ColumnID<Cells>> extends TableData<Cells, ID> {
  readonly rows: readonly TableRow<Cells>[]
}

/** The data of a table whose rows are all here. The table filters, sorts and pages them itself. */
export function createTableData<
  const Cells extends WireCells<Cells> = TabularCellRecord,
  const ID extends ColumnID<NoInfer<Cells>> = ColumnID<Cells>,
>({ columns, rows }: { readonly columns: readonly TableColumn<ID>[]; readonly rows: readonly TableRow<Cells>[] }): LocalTableData<Cells, ID> {
  return { columns, rows, connectRows: connectLocalRows<Cells> }
}

/** How many rows one read of the matching set takes; it stays under the source's row ceiling. */
const MATCHING_CHUNK = 10_000

const LOCAL_POLICIES = Object.freeze({ comparators: createTabularComparators(), predicates: createTabularPredicates() })

function connectLocalRows<Cells extends WireCells<Cells>>({ data, columns, columnIDs, query, pageSize }: TableRowsContext): TableRows<Cells> {
  const rows = () => (data() as LocalTableData<Cells>).rows
  const rowIDs = computed<string[]>(previous => stableIDs(rows().map(row => row.id), previous))
  const rowsByID = computed(() => new Map(rows().map(row => [row.id, row])))

  // The client source slices, sorts, filters and rejects duplicate row IDs, and it indexes the rows when it is
  // made, so it is kept until the rows, the columns, the schema revision or a deep change of the data replaces
  // them. Cells render from the reactive rows and the source reads their values when it resolves.
  let version = 0
  let kept: { readonly rows: unknown; readonly ids: string[]; readonly columns: unknown; readonly revision: number; readonly version: number; readonly source: ReturnType<typeof createClientTabularSource> } | undefined
  function clientSource({ columnSchemaRevision: revision }: TabularRequest) {
    if (kept?.rows !== rows() || kept.ids !== rowIDs.value || kept.columns !== columns() || kept.revision !== revision || kept.version !== version) {
      kept = {
        rows: rows(), ids: rowIDs.value, columns: columns(), revision, version,
        source: createClientTabularSource<TableRow<Cells>>({
          records: rows(),
          columnSchema: { revision, columns: columns(), headers: [] },
          getRowID: row => row.id,
          getValue: (row, column) => getTabularCellValue(row.cells, column),
          cellMaterialization: 'access-range',
          policies: LOCAL_POLICIES,
        }),
      }
    }
    return kept.source
  }

  /** The request that was answered last, whose query tells which rows match. */
  let latest: TabularRequest
  const queried = ref(false)
  function answer(request: TabularRequest) {
    latest = request
    queried.value = Object.values(request.query).some(descriptors => descriptors.length > 0)
    return clientSource(request).resolve(request)
  }
  function resolve(request: TabularRequest): TabularViewResponse {
    const result = answer(request)
    if (!result.ok) throw new Error(`Tabular source: ${result.error.code}`)
    return numbered(result.value, request)
  }
  /**
   * Every source counts its answers from one and is replaced with the rows, so the request numbers them. The way to
   * ask for a row, by which the table lets go of rows that are gone, is no part of the data a spread copies.
   */
  function numbered(view: TabularViewResponse, { requestID }: TabularRequest): TabularViewResponse {
    return { ...view, viewRevision: requestID, ...(view.hasRow === undefined ? {} : { hasRow: view.hasRow }) }
  }
  /** Reads a chunk of a page at a time from the same source that answers the view. */
  function matchingIDs(): readonly string[] {
    const ids: string[] = []
    for (let page = 1; ; page += 1) {
      const request = { ...latest, access: { kind: 'page', page, itemsPerPage: MATCHING_CHUNK, cursor: null } } as const
      const result = clientSource(request).resolve(request)
      if (!result.ok) break
      for (const row of result.value.rows) if (row.kind === 'leaf') ids.push(row.id)
      if (result.value.rows.length < MATCHING_CHUNK) break
    }
    return ids
  }

  const request: TabularRequest = {
    protocolVersion: 1, requestID: 1, sourceGeneration: 0, queryRevision: 0, expansionRevision: 0, columnSchemaRevision: 0,
    query, expansion: [], access: { kind: 'page', page: 1, itemsPerPage: pageSize, cursor: null },
  }
  // Rows or a query that the source refuses are left to the first request, whose failure the table shows.
  const initial = answer(request)
  return {
    resolve: Object.assign(resolve, { columnSchema: { columns: columns(), headers: [] } }),
    ...(initial.ok ? { initialView: numbered(initial.value, request) } : {}),
    all: { row: id => rowsByID.value.get(id), matchingIDs },
    canReadByID: () => true,
    refresh: () => { version += 1 },
    follow(view) {
      const settle = () => { version += 1; view.reload() }
      watch([rowIDs, columnIDs], settle)
      // Without a query a changed cell only draws itself again; with one it can move, leave or join the rows.
      watch(() => queried.value ? rows() : undefined, (next, previous) => { if (next && previous) settle() }, { deep: true })
    },
  }
}
