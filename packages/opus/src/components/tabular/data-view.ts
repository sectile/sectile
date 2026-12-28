import type {
  TabularAcceptedViewState, TabularCellAddress, TabularProjectedRow, TabularQuery, TabularRequestState, TabularResolver, TabularResult, TabularRowSelection,
  TabularWireValue,
} from '@sectile/tabular'
import type { TabularCSVExportResult, TabularExportAdapter, TabularExportOptions, TabularExportScope, TabularRangeProjection } from '@sectile/tabular/interchange'
import { getTabularCellValue, type TabularPageNavigation } from '@sectile/tabular/model'
import type { DataTableEvent, UseDataTableOptions } from '@sectile/vue/data-table'
import { computed, h, watch, type Component, type VNodeChild } from 'vue'
import UIPagination from '../navigation/UIPagination.vue'
import { useMessages } from '../shared/opus.messages'
import { pageSizeOf, useTableColumns, type ColumnID, type TableCell, type TableMode, type TableRow, type WireCells } from './table-columns'
import { EMPTY_QUERY, type TableData } from './table-data'
import { readVisibleColumns, selectedRows, useTableView, type TableViewParts, type TableViewProps } from './table-view'
import { announceSelection, tabularMessages, type TabularSelectionAnnouncement } from './tabular.messages'
import { SELECTION_COLUMN } from './tabular.query'

/**
 * What an export or a copy came to, for an application that shows it somewhere of its own, such as the footer
 * of the frame around the table. The table also announces the same outcome in a polite live region.
 */
export type TabularTransferOutcome =
  | { readonly kind: 'export'; readonly ok: true; readonly scope: TabularExportScope; readonly rowCount: number; readonly fileName: string }
  | { readonly kind: 'export'; readonly ok: false; readonly scope: TabularExportScope; readonly error: unknown }
  | { readonly kind: 'copy'; readonly ok: true; readonly rowCount: number; readonly columnCount: number }
  | { readonly kind: 'copy'; readonly ok: false; readonly reason: 'no-cell' | 'clipboard'; readonly error: unknown }

/** What every finished table and grid takes, whichever way its rows come. */
export interface DataViewProps<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> extends TableViewProps<Cells> {
  /** The columns and the way to the rows, from `createTableData` or `createRemoteTableData`. */
  data: TableData<Cells, ID>
  pageSize?: number | undefined
  /** The filters and sort rules. Give it with `onUpdate:query` to control them; omit it to let the table keep them. */
  query?: TabularQuery | undefined
  /** The filters and sort rules a table that keeps them starts with. */
  defaultQuery?: TabularQuery | undefined
  'onUpdate:query'?: ((query: TabularQuery) => void) | undefined
  /** Reports each request that failed or whose answer the table refused. The table shows the failure and a retry button. */
  onSourceError?: ((error: unknown) => void) | undefined
  /** The component that shows a menu exporting the view, the selection or every matching row as CSV, `TabularExportMenu`. */
  exportMenu?: Component | undefined
  /** The name of the downloaded file, without its extension. */
  exportFileName?: string | undefined
  /** Reports how each export and copy ended: the file, the row count, the scope, or the failure. */
  onTransfer?: ((outcome: TabularTransferOutcome) => void) | undefined
  /** `visible` (the default) shows the outcome text beside the buttons; `hidden` leaves it to `onTransfer` and keeps only the live region. */
  transferStatus?: 'visible' | 'hidden' | undefined
}

/** The controller of a table or a grid, as far as both are alike. */
interface DataViewController {
  readonly snapshot: { readonly value: unknown }
  readonly acceptedViewState: { readonly value: TabularAcceptedViewState }
  readonly requestState: { readonly value: TabularRequestState }
  readonly pagination: { readonly value: TabularPageNavigation | null }
  dispatch(event: Extract<DataTableEvent, { readonly type: 'set-page' | 'set-items-per-page' | 'set-row-selection' }>): { readonly ok: boolean }
  reload(): void
  replaceResolver(resolver: TabularResolver<AbortSignal>): void
}

export type DataViewOptions = Pick<UseDataTableOptions<TabularResolver<AbortSignal>>,
  'source' | 'initialView' | 'defaultAccessState' | 'spanPolicies' | 'selectionMode' | 'isRowSelectable' | 'rowSelection' | 'onRowSelectionChange' |
  'query' | 'defaultQuery' | 'onQueryChange' | 'onSourceError'>

/** What tells a table from a grid. Each finished component brings its own, so neither carries the other. */
export interface DataViewProfile<View extends DataViewController> {
  readonly mode: TableMode
  readonly use: (options: DataViewOptions) => View
  readonly partsOf: (view: View) => TableViewParts
  readonly exportRows: (view: View, adapter: TabularExportAdapter<TabularCSVExportResult>, options: Omit<TabularExportOptions, 'resolve'>) => Promise<TabularResult<TabularCSVExportResult>>
  /** The button that copies cells, which only a grid has. */
  readonly copyButton?: () => Component | undefined
}

export interface DataViewContext<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> {
  readonly props: DataViewProps<Cells, ID> & { readonly onCommand?: unknown; readonly onError?: unknown }
  readonly attrs: Record<string, unknown>
  readonly slots: { readonly cell?: (scope: TableCell<Cells, ID>) => VNodeChild }
}

const pageOf = (itemsPerPage: number) => ({ kind: 'page', page: 1, itemsPerPage, visibleRowCount: null, pagination: null } as const)

/** Everything a finished table or grid does with its data: the query, the pages, the selection and the transfers. */
export function useDataView<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>, View extends DataViewController>(
  profile: DataViewProfile<View>, { props, attrs, slots }: DataViewContext<Cells, ID>,
) {
  const { connectRows } = props.data
  if (typeof connectRows !== 'function') throw new TypeError('The `data` of a table comes from `createTableData` or `createRemoteTableData`.')
  watch(() => props.data.connectRows, () => {
    throw new TypeError('A mounted table keeps the kind of its data. Give the table another `key` to change between local and remote rows.')
  })
  // Data of the other kind changes nothing beyond the error above.
  const data = computed<TableData<Cells, ID>>(previous => previous === undefined || props.data.connectRows === connectRows ? props.data : previous)
  const pageSize = computed(() => pageSizeOf(props.pageSize))
  const table = useTableColumns<ID>(profile.mode, () => data.value.columns, props)
  const { selectable } = table
  const rows = connectRows({
    data: () => data.value, columns: () => table.definitions.value, columnIDs: () => table.ids.value,
    query: props.query ?? props.defaultQuery ?? EMPTY_QUERY, pageSize: pageSize.value,
  })

  /** The view on the screen, which stays while the next one loads. */
  const shown = computed(() => view.acceptedViewState.value.kind === 'none' ? undefined : view.acceptedViewState.value.view)
  const shownRows = computed(() => new Map(shown.value?.rows.map(row => [row.id, row as unknown as TableRow<Cells>])))
  /** Of rows that are all here a missing one is gone; otherwise it is on a page where a person could choose it. */
  function isSelectable(id: string): boolean {
    const row = rows.all ? rows.all.row(id) : shownRows.value.get(id)
    return row === undefined ? rows.all === undefined : props.isRowSelectable?.(row) ?? true
  }
  const controlled = props.selected !== undefined
  /** The ids reported last. A table that keeps its own selection holds exactly these. */
  let reported: readonly string[] = []
  function selectionChanged(next: TabularRowSelection) {
    // Only ids are reported, so "all matching" is settled into the rows at hand. Rows that come later are not
    // chosen without a report, and the checkboxes show what was reported.
    const rowIDs = next.kind === 'explicit-rows' ? next.rowIDs : rowsAtHand(next.excludedRowIDs)
    if (!controlled && next.kind === 'all-matching') {
      // The settled selection reaches this function again, and that is the one reported.
      if (view.dispatch({ type: 'set-row-selection', selection: { kind: 'explicit-rows', rowIDs } }).ok) return
    }
    reported = rowIDs
    props['onUpdate:selected']?.(rowIDs)
  }
  /** Every matching row when all of them are here, otherwise the rows of the page beside those chosen before. */
  function rowsAtHand(excludedRowIDs: readonly string[]): readonly string[] {
    const excluded = new Set(excludedRowIDs)
    const former = controlled ? props.selected ?? [] : reported
    const ids = rows.all ? rows.all.matchingIDs() : new Set([...former, ...shownRows.value.keys()])
    return [...ids].filter(id => !excluded.has(id) && isSelectable(id))
  }
  const messages = useMessages('tabular', tabularMessages)
  /** Tells how many rows a "select all" came to; without all rows here it has not chosen every one that matches. */
  function announceRows(announcement: TabularSelectionAnnouncement) {
    return announceSelection(messages.value, announcement.change !== 'all-matching' ? announcement
      : { change: rows.all ? 'all-matching' : 'select', count: { kind: 'known', value: rowsAtHand([]).length } })
  }

  const view = profile.use({
    source: rows.resolve,
    ...(rows.initialView === undefined ? {} : { initialView: rows.initialView }),
    defaultAccessState: pageOf(pageSize.value),
    spanPolicies: table.spanPolicies,
    selectionMode: props.selectionMode ?? 'none',
    ...(selectable ? { isRowSelectable: isSelectable, onRowSelectionChange: selectionChanged } : {}),
    ...(selectable && controlled ? { rowSelection: selectedRows(() => props.selected) } : {}),
    ...(props.query === undefined
      ? props.defaultQuery === undefined ? {} : { defaultQuery: props.defaultQuery }
      : { query: computed<TabularQuery>({ get: () => props.query ?? EMPTY_QUERY, set: (_next: TabularQuery) => {} }) }),
    onQueryChange: next => props['onUpdate:query']?.(next),
    onSourceError: error => props.onSourceError?.(error),
  })
  rows.follow(view)
  watch(pageSize, itemsPerPage => { view.dispatch({ type: 'set-items-per-page', itemsPerPage }) })

  function selectionEmpty(): boolean {
    const snapshot = view.snapshot.value as { readonly state?: { readonly rowSelection: TabularRowSelection }; readonly tabular?: { readonly state: { readonly rowSelection: TabularRowSelection } } }
    const chosen = (snapshot.tabular ?? snapshot).state?.rowSelection
    return chosen === undefined || (chosen.kind === 'explicit-rows' && chosen.rowIDs.length === 0)
  }
  // Rows that are all here show as they are now, while the view keeps the cells it was read with. What leaves the
  // table takes them from the rows as well.
  const { all } = rows
  const format = all && ((value: TabularWireValue, { rowID, columnID }: TabularCellAddress) => {
    const row = all.row(rowID)
    return row === undefined ? value : getTabularCellValue(row.cells, columnID)
  })
  const copied = {
    getProjection(): TabularRangeProjection {
      const projection = (view as unknown as { getProjection(): TabularRangeProjection }).getProjection()
      if (all === undefined) return projection
      return { ...projection, rows: projection.rows.map(entry => {
        const cells = entry.row.kind === 'leaf' ? all.row(entry.row.id)?.cells : undefined
        return cells === undefined ? entry : { row: { ...entry.row, cells } as TabularProjectedRow }
      }) }
    },
  }
  const exporter = (adapter: TabularExportAdapter<TabularCSVExportResult>, options: Pick<TabularExportOptions, 'scope' | 'signal'>) => {
    const chunkSize = rows.exportPageSize?.()
    return profile.exportRows(view, adapter, {
      ...options, columns: readVisibleColumns(view), ...(format ? { format } : {}), ...(chunkSize === undefined ? {} : { chunkSize }),
    })
  }

  function actions() {
    const buttons: VNodeChild[] = []
    const status = props.transferStatus === undefined ? {} : { status: props.transferStatus }
    const copyButton = profile.copyButton?.()
    if (copyButton) {
      buttons.push(h(copyButton, {
        controller: copied,
        ...(selectable ? { exclude: [SELECTION_COLUMN] } : {}),
        ...status,
        onCopied: (details: { readonly rowCount: number; readonly columnCount: number }) => props.onTransfer?.({ kind: 'copy', ok: true, ...details }),
        onError: (details: { readonly error: unknown; readonly reason: 'no-cell' | 'clipboard' }) => props.onTransfer?.({ kind: 'copy', ok: false, ...details }),
      }))
    }
    if (props.exportMenu) {
      const canExportSelection = selectable && rows.canReadByID()
      buttons.push(h(props.exportMenu, {
        exporter, fileName: props.exportFileName ?? 'export', selectionEmpty: !canExportSelection || selectionEmpty(),
        scopes: canExportSelection ? ['view', 'selection', 'all-matching'] : ['view', 'all-matching'],
        ...status,
        onDone: (details: { readonly scope: TabularExportScope; readonly rowCount: number; readonly fileName: string }) => props.onTransfer?.({ kind: 'export', ok: true, ...details }),
        onError: (details: { readonly scope: TabularExportScope; readonly error: unknown }) => props.onTransfer?.({ kind: 'export', ok: false, ...details }),
      }))
    }
    return buttons
  }

  function pager() {
    const navigation = view.pagination.value
    // Nothing is known about the pages before the first answer, and a single page needs no pager.
    if (navigation === null || shown.value === undefined || (navigation.ended && navigation.pageCount === 1)) return null
    const { page, itemsPerPage, total, firstPage, pageCount, ended } = navigation
    return h(UIPagination, {
      total, modelValue: page, itemsPerPage, firstPage, pageCount, ended, loading: view.requestState.value.pendingRequest !== null,
      'onUpdate:modelValue': (next: number) => { view.dispatch({ type: 'set-page', page: next }) },
    })
  }

  const render = useTableView<Cells, ID>({
    props, columns: table, attrs, slots, controller: view, parts: profile.partsOf(view), actions, pager, announceSelection: announceRows,
    listeners: { get onCommand() { return props.onCommand }, get onError() { return props.onError } },
    rowOf: row => rows.all ? rows.all.row(row.id) : row as unknown as TableRow<Cells>,
  })
  return { render, reload: () => { rows.refresh?.(); view.reload() } }
}
