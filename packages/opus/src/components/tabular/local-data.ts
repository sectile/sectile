import { createTabularComparators, createTabularPredicates } from '@sectile/tabular/policies'
import type { TabularCSVExportResult, TabularExportAdapter, TabularExportOptions, TabularExportScope, TabularRangeProjection } from '@sectile/tabular/interchange'
import { getTabularPageNavigation } from '@sectile/tabular/model'
import { createClientTabularSource } from '@sectile/tabular/source'
import type { TabularAccessState, TabularCellRecord, TabularRequest, TabularRowSelection } from '@sectile/tabular'
import { exportDataGrid, useDataGrid, type DataGridCommand, type DataGridError } from '@sectile/vue/data-grid'
import { exportDataTable, useDataTable, type DataTableCommand, type DataTableError } from '@sectile/vue/data-table'
import { computed, h, ref, watch, type Component, type VNodeChild } from 'vue'
import UIPagination from '../navigation/UIPagination.vue'
import { pageSizeOf, readCell, stableIDs, useTableColumns, type ColumnID, type TableCell, type TableColumn, type TableRow, type WireCells } from './table-columns'
import { readVisibleColumns, selectedRows, useTableView, type TableViewProps } from './table-view'
import { createUIDataGridComponents, createUIDataTableComponents } from './tabular.components'
import { SELECTION_COLUMN } from './tabular.query'

export interface TableData<Cells extends WireCells<Cells> = TabularCellRecord, ID extends string = ColumnID<Cells>> {
  readonly rows: readonly TableRow<Cells>[]
  readonly columns: readonly TableColumn<ID>[]
}

export function createTableData<
  const Cells extends WireCells<Cells> = TabularCellRecord,
  const ID extends ColumnID<NoInfer<Cells>> = ColumnID<Cells>,
>(data: TableData<Cells, ID>): TableData<Cells, ID> {
  return data
}

/**
 * What an export or a copy came to, for an application that shows it somewhere of its own, such as the footer
 * of the frame around the table. The table also announces the same outcome in a polite live region.
 */
export type TabularTransferOutcome =
  | { readonly kind: 'export'; readonly ok: true; readonly scope: TabularExportScope; readonly rowCount: number; readonly fileName: string }
  | { readonly kind: 'export'; readonly ok: false; readonly scope: TabularExportScope; readonly error: unknown }
  | { readonly kind: 'copy'; readonly ok: true; readonly rowCount: number; readonly columnCount: number }
  | { readonly kind: 'copy'; readonly ok: false; readonly reason: 'no-cell' | 'clipboard'; readonly error: unknown }

export interface LocalDataProps<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> extends TableViewProps<Cells> {
  data: TableData<Cells, ID>
  pageSize?: number | undefined
  /** The component that shows a menu exporting the view, the selection or every matching row as CSV, `TabularExportMenu`. */
  exportMenu?: Component | undefined
  /** The name of the downloaded file, without its extension. */
  exportFileName?: string | undefined
  /** Reports how each export and copy ended: the file, the row count, the scope, or the failure. */
  onTransfer?: ((outcome: TabularTransferOutcome) => void) | undefined
  /** `visible` (the default) shows the outcome text beside the buttons; `hidden` leaves it to `onTransfer` and keeps only the live region. */
  transferStatus?: 'visible' | 'hidden' | undefined
}

// The Vue root rethrows an error when no error listener is attached.
export interface LocalDataGridProps<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> extends LocalDataProps<Cells, ID> {
  /** `visual` (default) draws a merged cell and keeps every cell in the accessibility tree; `merged` states it with ARIA. */
  'spanSemantics'?: 'visual' | 'merged'
  /** The component that shows a button copying the cell range, or the current cell, to the clipboard, `TabularCopyButton`. */
  'copyButton'?: Component | undefined
  'onCommand'?: (command: DataGridCommand) => void
  'onError'?: (error: DataGridError) => void
}

export interface LocalDataTableProps<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> extends LocalDataProps<Cells, ID> {
  'onCommand'?: (command: DataTableCommand) => void
  'onError'?: (error: DataTableError) => void
}

type LocalDataMode = 'table' | 'grid'
type LocalDataListeners<Mode extends LocalDataMode> = { readonly 'onUpdate:selected': ((ids: readonly string[]) => void) | undefined } & (Mode extends 'table'
  ? { readonly onCommand: ((command: DataTableCommand) => void) | undefined; readonly onError: ((error: DataTableError) => void) | undefined }
  : { readonly onCommand: ((command: DataGridCommand) => void) | undefined; readonly onError: ((error: DataGridError) => void) | undefined })

/** How many rows one read of the matching set takes; it stays under the source's row ceiling. */
const MATCHING_CHUNK = 10_000

const LOCAL_POLICIES = Object.freeze({ comparators: createTabularComparators(), predicates: createTabularPredicates() })

export function useLocalDataView<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>, Mode extends LocalDataMode>(
  mode: Mode,
  props: LocalDataProps<Cells, ID>,
  attrs: Record<string, unknown>,
  slots: { cell?: (scope: TableCell<Cells, ID>) => VNodeChild },
  listeners: LocalDataListeners<NoInfer<Mode>>,
) {
  const pageSize = computed(() => pageSizeOf(props.pageSize))
  const rowIDs = computed<string[]>(previous => stableIDs(props.data.rows.map(row => row.id), previous))
  const rowsByID = computed(() => new Map(props.data.rows.map(row => [row.id, row])))
  const table = useTableColumns<ID>(mode, () => props.data.columns, props)
  const { definitions, ids: columnIDs, selectable } = table
  const queried = ref(false)

  // The client source slices, sorts, filters and rejects duplicate row IDs, and it indexes the rows when it is
  // made, so it is kept until the rows, the columns, the schema revision or a deep change of the data replaces
  // them. Cells render from the reactive rows and the source reads their values when it resolves.
  let version = 0
  let kept: { readonly rows: unknown; readonly ids: string[]; readonly columns: unknown; readonly revision: number; readonly version: number; readonly source: ReturnType<typeof createClientTabularSource> } | undefined
  function clientSource(request: TabularRequest) {
    if (kept?.rows !== props.data.rows || kept.ids !== rowIDs.value || kept.columns !== definitions.value || kept.revision !== request.columnSchemaRevision || kept.version !== version) {
      kept = {
        rows: props.data.rows, ids: rowIDs.value, columns: definitions.value, revision: request.columnSchemaRevision, version,
        source: createClientTabularSource<TableRow<Cells>>({
          records: props.data.rows,
          columnSchema: { revision: request.columnSchemaRevision, columns: definitions.value, headers: [] },
          getRowID: row => row.id,
          getValue: (row, column) => readCell(row.cells, column),
          cellMaterialization: 'access-range',
          policies: LOCAL_POLICIES,
        }),
      }
    }
    return kept.source
  }
  function resolve(request: TabularRequest) {
    const result = clientSource(request).resolve(request)
    if (!result.ok) throw new Error(`Tabular source: ${result.error.code}`)
    return { ...result.value, viewRevision: request.requestID }
  }

  // The request the source answered last holds the query the rows are filtered by, which the page correction needs.
  let latest: TabularRequest | undefined
  /** How many rows the current query matches among the current rows. */
  function matchingRowCount(size: number) {
    if (latest === undefined) return props.data.rows.length
    const request = { ...latest, access: { kind: 'page', page: 1, itemsPerPage: size, cursor: null } } as const
    const result = clientSource(request).resolve(request)
    return result.ok && result.value.visibleRowCount.kind === 'known' ? result.value.visibleRowCount.value ?? 0 : props.data.rows.length
  }
  /**
   * The ids of every row the current query matches, in the order the query gives them. The rows are all here,
   * so a bulk selection reads them from the same source that answers the view, a chunk of a page at a time.
   */
  function matchingRowIDs(): string[] {
    if (latest === undefined) return [...rowIDs.value]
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
  function source(request: TabularRequest) {
    latest = request
    queried.value = Object.values(request.query).some(descriptors => descriptors.length > 0)
    return resolve(request)
  }
  const access = { kind: 'page', page: 1, itemsPerPage: pageSize.value, cursor: null } as const
  const defaultAccessState = { ...access, visibleRowCount: null, pagination: null } satisfies TabularAccessState
  const initialView = rowsByID.value.size === rowIDs.value.length ? resolve({
    protocolVersion: 1, requestID: 1, sourceGeneration: 0, queryRevision: 0, expansionRevision: 0, columnSchemaRevision: 0,
    query: { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }, expansion: [], access,
  }) : undefined
  const isSelectable = (id: string) => {
    const row = rowsByID.value.get(id)
    return row !== undefined && (props.isRowSelectable?.(row) ?? true)
  }
  /** What a person chose as the list the owner reports: "all matching" is named as the selectable rows it covers now. */
  function chosenRowIDs(next: TabularRowSelection): readonly string[] {
    if (next.kind === 'explicit-rows') return next.rowIDs
    const excluded = new Set(next.excludedRowIDs)
    return matchingRowIDs().filter(id => !excluded.has(id) && isSelectable(id))
  }
  const controlled = props.selected !== undefined
  /**
   * An "all matching" proposal names every matching row, the unselectable ones too. A table that keeps its own
   * selection records them as exclusions in the state it applies, so its checkboxes show what is reported.
   */
  function withoutUnselectable(next: TabularRowSelection): TabularRowSelection {
    if (next.kind !== 'all-matching' || props.isRowSelectable === undefined) return next
    const excluded = new Set(next.excludedRowIDs)
    const unselectable = matchingRowIDs().filter(id => !excluded.has(id) && !isSelectable(id))
    return unselectable.length === 0 ? next : { ...next, excludedRowIDs: [...next.excludedRowIDs, ...unselectable] }
  }
  function selectionChanged(next: TabularRowSelection) {
    const settled = controlled ? next : withoutUnselectable(next)
    // The corrected selection reaches this function again, and that is the one reported.
    if (settled !== next && view.dispatch({ type: 'set-row-selection', selection: settled }).ok) return
    listeners['onUpdate:selected']?.(chosenRowIDs(next))
  }
  const selection = {
    selectionMode: props.selectionMode ?? 'none',
    ...selectable ? { onRowSelectionChange: selectionChanged, isRowSelectable: isSelectable } : {},
    ...selectable && controlled ? { rowSelection: selectedRows(() => props.selected) } : {},
  }
  const options = { source, defaultAccessState, spanPolicies: table.spanPolicies, ...selection, ...(initialView === undefined ? {} : { initialView }) }
  const spanSemantics = (props as Partial<LocalDataGridProps<Cells, ID>>).spanSemantics
  const view = mode === 'table'
    ? useDataTable(options)
    : useDataGrid({ ...options, ...(spanSemantics === undefined ? {} : { spanSemantics }) })
  const parts = mode === 'table'
    ? createUIDataTableComponents(view as ReturnType<typeof useDataTable>)
    : createUIDataGridComponents(view as ReturnType<typeof useDataGrid>)

  // The owner keeps the page and, once a view settles, the count after filtering.
  const accessState = computed(() => {
    const snapshot = view.snapshot.value
    return ('tabular' in snapshot ? snapshot.tabular : snapshot).state.accessState
  })
  const page = computed(() => accessState.value.kind === 'page' ? accessState.value.page : 1)
  const total = computed(() => accessState.value.kind === 'page' && accessState.value.visibleRowCount !== null
    ? accessState.value.visibleRowCount : props.data.rows.length)
  /** How many pages `count` rows make at `size` rows a page, which is the owner's rule for the pager. */
  function pagesOf(count: number, size: number) {
    const snapshot = view.snapshot.value
    const { state } = 'tabular' in snapshot ? snapshot.tabular : snapshot
    const accessState = { kind: 'page', page: 1, itemsPerPage: size, visibleRowCount: count, pagination: null } as const
    return getTabularPageNavigation({ state: { ...state, accessState } })?.pageCount ?? 1
  }
  const pageCount = computed(() => pagesOf(total.value, pageSize.value))
  function showPage(next: number) {
    view.dispatch({ type: 'set-access', accessState: { kind: 'page', page: next, itemsPerPage: pageSize.value, visibleRowCount: null, pagination: null } })
  }
  /**
   * The owner rejects a page past the end, so every change of the rows moves the page back first, counting the
   * rows the filters leave. A changed page size always shows a page, which loads it; otherwise the view reloads.
   */
  function settleRows(size: number, resized: boolean) {
    version += 1
    const next = Math.min(page.value, pagesOf(matchingRowCount(size), size))
    if (resized || next !== page.value) showPage(next)
    else view.reload()
  }
  watch([pageSize, rowIDs, columnIDs], ([size], [previousSize]) => settleRows(size, size !== previousSize))
  watch(() => queried.value ? props.data.rows : undefined, (rows, previous) => {
    if (!rows || !previous) return
    settleRows(pageSize.value, false)
  }, { deep: true })

  const selectionEmpty = () => {
    const snapshot = view.snapshot.value
    const chosen = ('tabular' in snapshot ? snapshot.tabular : snapshot).state.rowSelection
    return chosen.kind === 'explicit-rows' && chosen.rowIDs.length === 0
  }
  const exporter = (adapter: TabularExportAdapter<TabularCSVExportResult>, exportOptions: Pick<TabularExportOptions, 'scope' | 'signal'>) => {
    const options = { ...exportOptions, columns: readVisibleColumns(view) }
    return mode === 'table'
      ? exportDataTable(view as ReturnType<typeof useDataTable>, adapter, options)
      : exportDataGrid(view as ReturnType<typeof useDataGrid>, adapter, options)
  }

  /** Only a grid copies cells; a table ignores the prop. */
  const copyButtonOf = () => mode === 'grid' ? (props as Partial<LocalDataGridProps<Cells, ID>>).copyButton : undefined
  function actions() {
    const buttons: VNodeChild[] = []
    const copyButton = copyButtonOf()
    if (copyButton) {
      buttons.push(h(copyButton, {
        controller: view as unknown as { getProjection(): TabularRangeProjection },
        ...selectable ? { exclude: [SELECTION_COLUMN] } : {},
        ...props.transferStatus === undefined ? {} : { status: props.transferStatus },
        onCopied: (details: { readonly rowCount: number; readonly columnCount: number }) => props.onTransfer?.({ kind: 'copy', ok: true, ...details }),
        onError: (details: { readonly error: unknown; readonly reason: 'no-cell' | 'clipboard' }) => props.onTransfer?.({ kind: 'copy', ok: false, ...details }),
      }))
    }
    if (props.exportMenu) {
      buttons.push(h(props.exportMenu, {
        exporter, fileName: props.exportFileName ?? 'export', selectionEmpty: selectable ? selectionEmpty() : true, scopes: selectable ? ['view', 'selection', 'all-matching'] : ['view', 'all-matching'],
        ...props.transferStatus === undefined ? {} : { status: props.transferStatus },
        onDone: (details: { readonly scope: TabularExportScope; readonly rowCount: number; readonly fileName: string }) => props.onTransfer?.({ kind: 'export', ok: true, ...details }),
        onError: (details: { readonly scope: TabularExportScope; readonly error: unknown }) => props.onTransfer?.({ kind: 'export', ok: false, ...details }),
      }))
    }
    return buttons
  }

  return useTableView<Cells, ID>({
    props, columns: table, attrs, slots, listeners, controller: view, parts, actions,
    rowOf: projected => rowsByID.value.get(projected.id),
    pager: () => pageCount.value > 1 && h(UIPagination, {
      total: total.value,
      itemsPerPage: pageSize.value,
      modelValue: page.value,
      'onUpdate:modelValue': showPage,
    }),
  })
}
