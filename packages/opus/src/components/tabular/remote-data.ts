import type { TabularCellRecord, TabularQuery, TabularRequest, TabularRowSelection } from '@sectile/tabular'
import { createTabularViewResponse } from '@sectile/tabular/source'
import { useDataTable, type DataTableCommand, type DataTableError } from '@sectile/vue/data-table'
import { computed, h, watch, type VNodeChild } from 'vue'
import type { DataSource } from '../headless/data-source.contracts'
import UICursorPagination from '../navigation/UICursorPagination.vue'
import UIPagination from '../navigation/UIPagination.vue'
import { pageSizeOf, readCell, useTableColumns, type ColumnID, type TableCell, type TableColumn, type TableRow, type WireCells } from './table-columns'
import { selectedRows, useTableView, type TableViewProps } from './table-view'
import { createUIDataTableComponents } from './tabular.components'

/** What a table asks its server for: one page of the rows that `query` filters and sorts. */
export type RemoteTableRequest = TabularRequest & { readonly access: Extract<TabularRequest['access'], { readonly kind: 'page' }> }

/** One page of rows, and what the server knows about the others. Without any of it no page follows. */
export interface RemoteTableResult<Cells extends WireCells<Cells> = TabularCellRecord> {
  /** Every page but the last is full. A cell without a value may be absent. */
  readonly rows: readonly TableRow<Cells>[]
  /** How many rows match on all pages, which gives the pager its page numbers. */
  readonly total?: number | undefined
  /** The cursor of the next page, or null on the last one. The request for that page carries it as `access.cursor`. */
  readonly nextCursor?: string | null | undefined
  /** Whether a page follows, for a server that knows neither a total nor a cursor. */
  readonly hasNextPage?: boolean | undefined
}

export interface RemoteDataTableProps<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> extends TableViewProps<Cells> {
  columns: readonly TableColumn<ID>[]
  /**
   * Reads one page. It starts when the table is mounted, and again for each filter, sort rule and page; the signal
   * aborts when a newer request replaces it. Another source object starts over at the first page.
   */
  source: DataSource<RemoteTableRequest, RemoteTableResult<Cells>>
  pageSize?: number | undefined
  /** The filters and sort rules. Give it with `onUpdate:query` to control them; omit it to let the table keep them. */
  query?: TabularQuery | undefined
  /** The filters and sort rules a table that keeps them starts with. */
  defaultQuery?: TabularQuery | undefined
  'onUpdate:query'?: ((query: TabularQuery) => void) | undefined
  /** Reports each request that failed or whose answer the table refused. The table shows the failure and a retry button. */
  onSourceError?: ((error: unknown) => void) | undefined
  onCommand?: ((command: DataTableCommand) => void) | undefined
  /** Reports an event the table refused. Without it the table throws the error. */
  onError?: ((error: DataTableError) => void) | undefined
}

const EMPTY_QUERY: TabularQuery = Object.freeze({
  sort: Object.freeze([]), filters: Object.freeze([]), groups: Object.freeze([]), aggregates: Object.freeze([]), pivots: Object.freeze([]),
})

export interface RemoteDataViewOptions<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> {
  readonly props: RemoteDataTableProps<Cells, ID>
  readonly attrs: Record<string, unknown>
  readonly slots: { readonly cell?: (scope: TableCell<Cells, ID>) => VNodeChild }
}

export function useRemoteDataView<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>>({ props, attrs, slots }: RemoteDataViewOptions<Cells, ID>) {
  const pageSize = computed(() => pageSizeOf(props.pageSize))
  const table = useTableColumns<ID>('table', () => props.columns, props)
  const { definitions, selectable } = table
  const pageState = (page: number) => ({ kind: 'page' as const, page, itemsPerPage: pageSize.value, visibleRowCount: null, pagination: null })
  const showPage = (page: number) => view.dispatch({ type: 'set-access', accessState: pageState(page) }).ok

  async function resolve(request: TabularRequest, context: { readonly signal: AbortSignal }) {
    const { access } = request as RemoteTableRequest
    const { rows, total, nextCursor, hasNextPage = typeof nextCursor === 'string' } = await props.source.read(request as RemoteTableRequest, context)
    // Rows may have left since the page was chosen. The last page that remains takes over from this request.
    if (total !== undefined && !context.signal.aborted && access.page > 1 && (access.page - 1) * access.itemsPerPage >= total) {
      if (!showPage(Math.max(1, Math.ceil(total / access.itemsPerPage)))) showPage(1)
    }
    const count = total ?? 'unknown'
    return createTabularViewResponse(request, {
      columns: definitions.value,
      rows: rows.map(({ id, cells }) => ({ kind: 'leaf' as const, id, cells: cellsOf(cells) })),
      matchingLeafCount: count,
      visibleRowCount: count,
      ...(total !== undefined && nextCursor === undefined ? {} : { pageInfo: { hasNextPage, ...(nextCursor === undefined ? {} : { nextCursor }) } }),
    })
  }
  /** The cells of the server, with null where a column has none. The others stay for the `cell` slot. */
  function cellsOf(cells: WireCells<TabularCellRecord>): TabularCellRecord {
    return Object.fromEntries([...Object.keys(cells), ...definitions.value.map(({ id }) => id)].map(id => [id, readCell(cells, id)]))
  }
  const source = Object.assign(resolve, { columnSchema: { columns: definitions.value, headers: [] } })

  const isSelectable = (id: string): boolean => {
    const row = loadedRows.value.get(id)
    // A row of another page was selectable when a person chose it.
    return row === undefined || (props.isRowSelectable?.(row) ?? true)
  }
  const view = useDataTable({
    source,
    defaultAccessState: pageState(1),
    spanPolicies: table.spanPolicies,
    selectionMode: props.selectionMode ?? 'none',
    ...(props.query === undefined
      ? props.defaultQuery === undefined ? {} : { defaultQuery: props.defaultQuery }
      : { query: computed<TabularQuery>({ get: () => props.query ?? EMPTY_QUERY, set: (_next: TabularQuery) => {} }) }),
    onQueryChange: next => props['onUpdate:query']?.(next),
    onSourceError: error => props.onSourceError?.(error),
    ...(selectable ? {
      isRowSelectable: isSelectable,
      onRowSelectionChange: (next: TabularRowSelection) => { if (next.kind === 'explicit-rows') props['onUpdate:selected']?.(next.rowIDs) },
      ...(props.selected === undefined ? {} : { rowSelection: selectedRows(() => props.selected) }),
    } : {}),
  })
  /** The view whose rows are on the screen, which stays while the next one loads. */
  const shown = computed(() => view.acceptedViewState.value.kind === 'none' ? undefined : view.acceptedViewState.value.view)
  const loadedRows = computed(() => new Map(shown.value?.rows.map(row => [row.id, row as unknown as TableRow<Cells>])))

  watch(pageSize, size => {
    const total = shown.value?.visibleRowCount
    // The cursors a server gave belong to the former page size, so only a count can tell where the page went.
    showPage(total?.kind === 'known' ? Math.min(view.pagination.value?.page ?? 1, Math.max(1, Math.ceil((total.value ?? 0) / size))) : 1)
  })
  watch(table.ids, () => view.reload())
  watch(() => props.source, () => {
    view.replaceResolver(source)
    // The request for the page of the former source is replaced before it is made.
    if (view.pagination.value?.page !== 1) showPage(1)
  })

  function pager() {
    const navigation = view.pagination.value
    if (shown.value === undefined || navigation === null) return null
    const { access, pageInfo, visibleRowCount } = shown.value
    const { page, hasPrevious, hasNext } = navigation
    // With page info the server moves from page to page; a count alone lets a person choose any page.
    if (pageInfo !== null) {
      return (page > 1 || pageInfo.hasNextPage || (access.kind === 'page' && access.page > 1)) && h(UICursorPagination, {
        modelValue: page, hasPrevious, hasNext, loading: view.requestState.value.pendingRequest !== null, 'onUpdate:modelValue': showPage,
      })
    }
    const total = visibleRowCount.kind === 'known' ? visibleRowCount.value ?? 0 : 0
    return total > pageSize.value && h(UIPagination, { total, itemsPerPage: pageSize.value, modelValue: page, 'onUpdate:modelValue': showPage })
  }

  const render = useTableView<Cells, ID>({
    props, columns: table, attrs, slots, controller: view, parts: createUIDataTableComponents(view), pager,
    listeners: { get onCommand() { return props.onCommand }, get onError() { return props.onError } },
    rowOf: row => row as unknown as TableRow<Cells>,
  })
  return { render, reload: () => view.reload() }
}
