import { createTabularComparators, createTabularPredicates } from '@sectile/tabular/policies'
import type { TabularCSVExportResult, TabularExportAdapter, TabularExportOptions, TabularExportScope, TabularRangeProjection } from '@sectile/tabular/interchange'
import { getTabularPageNavigation } from '@sectile/tabular/model'
import { createClientTabularSource } from '@sectile/tabular/source'
import type { TabularAccessState, TabularCellRecord, TabularColumnDefinition, TabularRequest, TabularRowSelection, TabularWireValue } from '@sectile/tabular'
import { exportDataGrid, useDataGrid, type DataGridCommand, type DataGridError } from '@sectile/vue/data-grid'
import { exportDataTable, useDataTable, type DataTableCommand, type DataTableError } from '@sectile/vue/data-table'
import { computed, defineComponent, h, ref, watch, type Component, type PropType, type VNodeChild } from 'vue'
import UIPagination from '../navigation/UIPagination.vue'
import { useMessages } from '../shared/opus.messages'
import { createUIDataGridComponents, createUIDataTableComponents } from './tabular.components'
import { readColumnPartitions, readFilters, SELECTION_COLUMN, type TabularFilterController, type TabularFilterKind, type TabularFilterOption, type TabularProjectionController } from './tabular.query'
import { tabularMessages } from './tabular.messages'
import UITabularFilterSummary from './UITabularFilterSummary.vue'
import type { CalendarGranularity } from '../temporal/temporal.runtime'

export interface TableColumn<ID extends string = string> {
  id: ID
  label: string
  align?: 'start' | 'center' | 'end'
  /**
   * What the column holds, which picks how it sorts (`number` and `date` start with the largest or latest
   * value) and which control filters it (a number or date range, a toggle for `boolean`, text otherwise).
   * Defaults to `text`.
   */
  type?: 'text' | 'number' | 'date' | 'boolean'
  /** Whether the column sorts; defaults to true. */
  sortable?: boolean
  /** Whether the column filters; defaults to true. */
  filterable?: boolean
  /** Choices of a text column's filter, shown as a choice list instead of a search field. */
  filterOptions?: readonly TabularFilterOption[]
  /** With `filterOptions`, lets the filter keep several values at once. */
  filterMultiple?: boolean
  /**
   * What the range calendar of a `date` column picks: a `day` (the default), `week`, `month` or `year`; the
   * range then covers every day of its first to last period. A `number` column accepts only `year`, for a
   * column that holds years.
   */
  filterGranularity?: CalendarGranularity
  /**
   * `ellipsis` (the default) keeps a value and the header on one line and cuts off what does not fit, showing
   * the whole text when the pointer or keyboard focus rests on the cell; `wrap` lets this column use more lines.
   */
  overflow?: 'ellipsis' | 'wrap'
  /** Pins the column to the start or end edge until a person unpins it. */
  pin?: 'start' | 'end'
  /** The column's width in pixels; without one the columns share the width of the table. */
  size?: number
  /** The narrowest and widest the column becomes, in pixels. */
  minSize?: number
  maxSize?: number
  /** A weight for sharing the free width; a column with a `size` and a weight starts at its size and grows. */
  grow?: number
  /**
   * Merges the cells of vertically adjacent rows whose values are equal into one cell; pass a function
   * to decide equality. A run never crosses a page, and a merged cell is read-only.
   */
  rowSpan?: boolean | ((left: TabularWireValue, right: TabularWireValue) => boolean)
  /** How many columns, this one included, the cell of a row spans to the right; 1 or fewer leaves it alone. */
  colSpan?: (row: { readonly id: string; readonly cells: TabularCellRecord }) => number
}

export type WireCells<Cells> = object & { [Key in keyof Cells]: TabularWireValue | undefined }

export interface TableRow<Cells extends WireCells<Cells> = TabularCellRecord> {
  id: string
  cells: Cells
}

export type ColumnID<Cells> = [Cells] extends [never] ? string : Cells extends object ? Extract<keyof Cells, string> : never

type CellValue<Cells, ID extends string> = [Cells] extends [never] ? TabularWireValue :
  Cells extends object ? ID extends keyof Cells
    ? Exclude<Cells[ID], undefined> | (undefined extends Cells[ID] ? null : string extends keyof Cells ? null : never)
    : null : never

export type TableCell<Cells extends WireCells<Cells> = TabularCellRecord, ID extends string = ColumnID<Cells>> = {
  [Key in ID]: {
    columnID: Key
    column: TableColumn<Key>
    row: TableRow<Cells>
    value: CellValue<Cells, Key>
  };
}[ID]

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

export interface LocalDataProps<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> {
  label: string
  data: TableData<Cells, ID>
  pageSize?: number | undefined
  /**
   * The component that filters a column from its header, `TabularFilterPopover`. Giving it shows a filter button
   * on each filterable column and the list of active filters above the table. The table imports no filter code
   * of its own, so a bundle without this prop carries none. A component of your own receives `controller`,
   * `column`, `label`, `columnLabel`, `kind` and `options`; mark the button it renders with
   * `data-opus-tabular-filter="<column id>"` so that removing the last filter chip returns focus to that button.
   */
  filterPopover?: Component | undefined
  /** The component that shows a menu of column actions (sort, filter, move, pin, hide) on each header, `TabularColumnMenu`. */
  columnMenu?: Component | undefined
  /** The component that shows a menu exporting the view, the selection or every matching row as CSV, `TabularExportMenu`. */
  exportMenu?: Component | undefined
  /** The name of the downloaded file, without its extension. */
  exportFileName?: string | undefined
  /** Reports how each export and copy ended: the file, the row count, the scope, or the failure. */
  onTransfer?: ((outcome: TabularTransferOutcome) => void) | undefined
  /** `visible` (the default) shows the outcome text beside the buttons; `hidden` leaves it to `onTransfer` and keeps only the live region. */
  transferStatus?: 'visible' | 'hidden' | undefined
  /** How many rows a person can select: `none` (the default) shows no selection control. */
  selectionMode?: 'none' | 'single' | 'multiple' | undefined
  /** Rows for which this is false cannot be selected. */
  isRowSelectable?: ((row: TableRow<Cells>) => boolean) | undefined
  /** The ids of the selected rows. Give it with `onUpdate:selected` to control the selection; omit it to let the table keep it. */
  selected?: readonly string[] | undefined
  /** Reports the ids of the selected rows after a person changes the selection. */
  'onUpdate:selected'?: ((ids: readonly string[]) => void) | undefined
  /** Draws the lines between `rows` (the default), `columns`, both (`grid`) or `none`. */
  lines?: 'rows' | 'columns' | 'grid' | 'none' | undefined
  /** Draws the table's outer border and rounded corners; defaults to true. */
  framed?: boolean | undefined
  /** Sets the height and padding of the rows: `comfortable` (the default) or `compact`. */
  density?: 'comfortable' | 'compact' | undefined
  /** Tints every other row, which helps the eye follow a wide row. */
  striped?: boolean | undefined
  /** The default for every column: `ellipsis` (the default) cuts off text that does not fit; `wrap` lets it use more lines. */
  overflow?: 'ellipsis' | 'wrap' | undefined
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

// The local client source executes every built-in comparator and predicate, so a column sorts and filters unless it opts out.
const SORT = Object.freeze(['sort'] as const)
const FILTER = Object.freeze(['filter'] as const)
const BOTH = Object.freeze(['sort', 'filter'] as const)
const NEITHER = Object.freeze([] as const)

function capabilitiesOf(column: { readonly sortable?: boolean | undefined; readonly filterable?: boolean | undefined }) {
  const sort = column.sortable !== false
  const filter = column.filterable !== false
  return sort ? filter ? BOTH : SORT : filter ? FILTER : NEITHER
}

function filterKindOf(column: TableColumn): TabularFilterKind {
  switch (column.type) {
    case 'number': return 'number'
    case 'date': return 'date'
    case 'boolean': return 'toggle'
    default: return column.filterOptions === undefined ? 'text' : column.filterMultiple ? 'multiple' : 'choice'
  }
}

/** How many rows one read of the matching set takes; it stays under the source's row ceiling. */
const MATCHING_CHUNK = 10_000

const LOCAL_POLICIES =Object.freeze({ comparators: createTabularComparators(), predicates: createTabularPredicates() })

function formatValue(value: TabularWireValue) {
  if (value === null) return ''
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function readCell(cells: WireCells<TabularCellRecord>, id: string): TabularWireValue {
  return Object.hasOwn(cells, id) ? cells[id] ?? null : null
}

function stableIDs(ids: string[], previous?: string[]) {
  return previous?.length === ids.length && ids.every((id, index) => id === previous[index]) ? previous : ids
}

export function useLocalDataView<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>, Mode extends LocalDataMode>(
  mode: Mode,
  props: LocalDataProps<Cells, ID>,
  attrs: Record<string, unknown>,
  slots: { cell?: (scope: TableCell<Cells, ID>) => VNodeChild },
  listeners: LocalDataListeners<NoInfer<Mode>>,
) {
  const pageSize = computed(() => {
    const size = props.pageSize ?? 20
    return Number.isFinite(size) ? Math.max(1, Math.trunc(size)) : 20
  })
  const rowIDs = computed<string[]>(previous => stableIDs(props.data.rows.map(row => row.id), previous))
  const columnIDs = computed<string[]>(previous => stableIDs(props.data.columns.map(column => column.id), previous))
  const rowsByID = computed(() => new Map(props.data.rows.map(row => [row.id, row])))
  const selectionMode = props.selectionMode ?? 'none'
  const selectable = selectionMode !== 'none'
  /** The buttons a header holds beside its title, which its minimum width has to leave room for. */
  const actionCount = (column: TableColumn<ID>) =>
    (column.sortable !== false ? 1 : 0) + (props.filterPopover && column.filterable !== false ? 1 : 0) + (props.columnMenu ? 1 : 0)
  /**
   * The least inline size a header keeps: 72 pixels for the title, 28 for each button and 24 of padding. It is a
   * default for a column that declares no width, so a `size` or a `maxSize` the column declares below it wins.
   */
  const headerFloor = (column: TableColumn<ID>) => Math.min(72 + 28 * actionCount(column) + 24, column.size ?? Infinity, column.maxSize ?? Infinity)
  /**
   * A grid lays every row out by the same column sizes, so a column without a size shares the free width
   * equally and never gets narrower than its title and buttons.
   */
  const gridSizing = (column: TableColumn<ID>) => mode === 'grid'
    ? { minSize: headerFloor(column), ...column.size === undefined ? { grow: 1 } : {} }
    : {}
  /**
   * A pinned table column takes a fixed size so its offset is known, 120 pixels unless the column says otherwise
   * (which is how a column pinned from the menu is sized too). The floor keeps that size from cutting its title
   * between the header's buttons.
   */
  const tableSizing = (column: TableColumn<ID>) => mode === 'table' ? { minSize: headerFloor(column) } : {}
  /**
   * A table lays its columns out by one fixed layout, so without a floor a narrow frame squeezes every column
   * to nothing; the table keeps the width its columns need and its scroll region scrolls instead.
   */
  const tableFloor = computed(() => mode === 'table'
    ? (selectable ? 48 : 0) + displayedColumns(visibleColumnIDs()).reduce((sum, column) => sum + Math.max(column.size ?? 0, headerFloor(column)), 0)
    : 0)
  const columns = computed<readonly TabularColumnDefinition[]>(() => [
    // The selection column leads the table, and it is pinned with any column that is pinned to the start so it stays first.
    ...selectable ? [{ id: SELECTION_COLUMN, size: 48, minSize: 48, ...props.data.columns.some(column => column.pin === 'start') ? { initialPin: 'start' as const } : {} }] : [],
    ...props.data.columns.map(column => ({
    id: column.id,
    // The label names the column in an export's header row.
    label: column.label,
    ...gridSizing(column),
    ...tableSizing(column),
    capabilities: capabilitiesOf(column),
    // Numbers and dates read best from the largest or latest value down, so their first sort goes that way.
    ...(column.type === undefined || column.type === 'text' ? {} : { sortComparator: column.type }),
    ...(column.type === 'number' || column.type === 'date' ? { sortFirstDirection: 'descending' as const } : {}),
    ...(column.pin === undefined ? {} : { initialPin: column.pin }),
    ...(column.size === undefined ? {} : { size: column.size }),
    ...(column.minSize === undefined ? {} : { minSize: column.minSize }),
    ...(column.maxSize === undefined ? {} : { maxSize: column.maxSize }),
    ...(column.grow === undefined ? {} : { grow: column.grow }),
    ...(column.rowSpan ? { rowSpan: { kind: 'equal-adjacent' as const, ...(typeof column.rowSpan === 'function' ? { equality: column.id } : {}) } } : {}),
    ...(column.colSpan ? { colSpan: { kind: 'policy' as const, policy: column.id } } : {}),
  }))])
  // A column's span rules are looked up by the column's id when a view is computed, so a rule that
  // changes between renders applies to the next view. A column added later has no policy and stays unmerged.
  const columnOf = (id: string) => props.data.columns.find(column => column.id === id)
  const spanPolicies = {
    equality: Object.fromEntries(props.data.columns.map(column => [column.id, (left: TabularWireValue, right: TabularWireValue) => {
      const rule = columnOf(column.id)?.rowSpan
      return typeof rule === 'function' ? rule(left, right) : left === right
    }])),
    colSpan: Object.fromEntries(props.data.columns.map(column => [column.id, (row: { readonly id: string; readonly cells: TabularCellRecord }) =>
      columnOf(column.id)?.colSpan?.(row) ?? 1])),
  }
  const queried = ref(false)

  // The client source slices, sorts, filters and rejects duplicate row IDs, and it indexes the rows when it is
  // made, so it is kept until the rows, the columns, the schema revision or a deep change of the data replaces
  // them. Cells render from the reactive rows and the source reads their values when it resolves.
  let version = 0
  let kept: { readonly rows: unknown; readonly ids: string[]; readonly columns: unknown; readonly revision: number; readonly version: number; readonly source: ReturnType<typeof createClientTabularSource> } | undefined
  function clientSource(request: TabularRequest) {
    if (kept?.rows !== props.data.rows || kept.ids !== rowIDs.value || kept.columns !== columns.value || kept.revision !== request.columnSchemaRevision || kept.version !== version) {
      kept = {
        rows: props.data.rows, ids: rowIDs.value, columns: columns.value, revision: request.columnSchemaRevision, version,
        source: createClientTabularSource<TableRow<Cells>>({
          records: props.data.rows,
          columnSchema: { revision: request.columnSchemaRevision, columns: columns.value, headers: [] },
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
  // The mode is read once, when the component is made: it decides whether the selection column exists.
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
    selectionMode,
    ...selectable ? { onRowSelectionChange: selectionChanged, isRowSelectable: isSelectable } : {},
    // Given a list, the table follows it and reports a person's choice; the caller applies it.
    ...selectable && controlled ? {
      rowSelection: computed<TabularRowSelection>({ get: () => ({ kind: 'explicit-rows' as const, rowIDs: props.selected ?? [] }), set: (_next: TabularRowSelection) => {} }),
    } : {},
  }
  const options = { source, defaultAccessState, spanPolicies, ...selection, ...(initialView === undefined ? {} : { initialView }) }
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

  const CellContent = defineComponent({
    props: {
      row: { type: Object as PropType<TableRow<Cells>>, required: true },
      column: { type: Object as PropType<TableColumn<ID>>, required: true },
      renderCell: Function as PropType<((scope: TableCell<Cells, ID>) => VNodeChild) | undefined>,
    },
    setup(cell) {
      return () => {
        const { row, column, renderCell } = cell
        const value = readCell(row.cells, column.id)
        const content = renderCell?.({ row, column, columnID: column.id, value } as TableCell<Cells, ID>) ?? formatValue(value)
        // An empty value renders nothing on the server, so the client must not expect a text node there: a
        // component whose root is an empty text vnode leaves its cell with fewer child nodes than the vdom.
        return content === '' ? null : content
      }
    },
  })

  const messages = useMessages('tabular', tabularMessages)
  const controller = view as unknown as TabularFilterController
  const rowControl = (mode === 'table' ? (parts as { SelectionControl?: Component }).SelectionControl : (parts as { RowSelectionControl?: Component }).RowSelectionControl) as Component
  const labels = computed(() => Object.fromEntries(props.data.columns.map(column => [column.id, column.label])))
  const columnsByID = computed(() => new Map<string, TableColumn<ID>>(props.data.columns.map(column => [column.id, column])))
  /** The data columns among Tabular's visible column ids; the selection column and ids the data no longer has fall away. */
  const displayedColumns = (ids: readonly string[]) => ids.flatMap(id => {
    const column = columnsByID.value.get(id)
    return column === undefined ? [] : [column]
  })
  const alignOf = (column: TableColumn<ID>) => column.align ?? (column.type === 'number' ? 'end' : undefined)

  /** The data columns a person can see, in the order Tabular displays them; the selection column holds no data. */
  function visibleColumnIDs(): string[] {
    const { start, center, end } = readColumnPartitions(view as unknown as TabularProjectionController)
    return [...start, ...center, ...end].filter(id => id !== SELECTION_COLUMN)
  }
  const selectionEmpty = () => {
    const snapshot = view.snapshot.value
    const chosen = ('tabular' in snapshot ? snapshot.tabular : snapshot).state.rowSelection
    return chosen.kind === 'explicit-rows' && chosen.rowIDs.length === 0
  }
  const exporter = (adapter: TabularExportAdapter<TabularCSVExportResult>, exportOptions: Pick<TabularExportOptions, 'scope' | 'signal'>) => {
    const options = { ...exportOptions, columns: visibleColumnIDs() }
    return mode === 'table'
      ? exportDataTable(view as ReturnType<typeof useDataTable>, adapter, options)
      : exportDataGrid(view as ReturnType<typeof useDataGrid>, adapter, options)
  }

  function heading(column: TableColumn<ID>, columnState: unknown) {
    const filters = readFilters(view.snapshot.value)
    const actions: VNodeChild[] = []
    if (column.sortable !== false) actions.push(h(parts.SortTrigger as Component, { column: column.id, 'aria-label': messages.value.sort(column.label) }))
    if (props.filterPopover && column.filterable !== false) {
      actions.push(h(props.filterPopover, {
        label: messages.value.filterColumn(column.label), columnLabel: column.label, controller, column: column.id, kind: filterKindOf(column),
        ...column.filterOptions === undefined ? {} : { options: column.filterOptions },
        ...column.filterGranularity === undefined ? {} : { granularity: column.filterGranularity },
      }))
    }
    if (props.columnMenu && columnState !== undefined) {
      actions.push(h(props.columnMenu, {
        column: column.id, label: column.label, controller,
        sortable: column.sortable !== false,
        filtered: filters.some(filter => filter.id === column.id), filterID: column.id,
        groupable: false,
      }))
    }
    if (actions.length === 0) return column.label
    return h('div', { class: 'opus-tabular-heading' }, [
      h('span', { class: 'opus-tabular-heading__label' }, column.label),
      h('span', { class: 'opus-tabular-heading__actions' }, actions),
    ])
  }

  const rowName = (row: TableRow<Cells>) => formatValue(readCell(row.cells, props.data.columns[0]?.id ?? '')) || row.id
  const selectionHeader = () => selectionMode === 'multiple'
    ? h(parts.BulkSelectionControl as Component, { target: { kind: 'visible-rows' }, 'aria-label': messages.value.selectPage })
    : h('span', { class: 'opus-tabular-visually-hidden' }, messages.value.selectionColumn)

  /** Only a grid copies cells; a table ignores the prop. */
  const copyButtonOf = () => mode === 'grid' ? (props as Partial<LocalDataGridProps<Cells, ID>>).copyButton : undefined

  return () => h(parts.Provider as Component, null, () => [
    (props.filterPopover || props.exportMenu || copyButtonOf()) && h('div', { class: 'opus-tabular-toolbar' }, [
      props.filterPopover ? h(UITabularFilterSummary, { controller, labels: labels.value }) : null,
      h('span', { class: 'opus-tabular-toolbar__actions' }, [
        copyButtonOf()
          ? h(copyButtonOf() as Component, {
            controller: view as unknown as { getProjection(): TabularRangeProjection },
            ...selectable ? { exclude: [SELECTION_COLUMN] } : {},
            ...props.transferStatus === undefined ? {} : { status: props.transferStatus },
            onCopied: (details: { readonly rowCount: number; readonly columnCount: number }) => props.onTransfer?.({ kind: 'copy', ok: true, ...details }),
            onError: (details: { readonly error: unknown; readonly reason: 'no-cell' | 'clipboard' }) => props.onTransfer?.({ kind: 'copy', ok: false, ...details }),
          }) : null,
        props.exportMenu
          ? h(props.exportMenu, {
            exporter, fileName: props.exportFileName ?? 'export', selectionEmpty: selectable ? selectionEmpty() : true, scopes: selectable ? ['view', 'selection', 'all-matching'] : ['view', 'all-matching'],
            ...props.transferStatus === undefined ? {} : { status: props.transferStatus },
            onDone: (details: { readonly scope: TabularExportScope; readonly rowCount: number; readonly fileName: string }) => props.onTransfer?.({ kind: 'export', ok: true, ...details }),
            onError: (details: { readonly scope: TabularExportScope; readonly error: unknown }) => props.onTransfer?.({ kind: 'export', ok: false, ...details }),
          }) : null,
      ]),
    ]),
    // The table scrolls inside its own region, so a table wider than its frame never carries the toolbar or the pagination away.
    h('div', { 'data-opus-tabular-scroll': '', 'tabindex': 0, 'role': 'region', 'aria-label': messages.value.scrollRegion(props.label) }, h(parts.Root as Component, {
      ...attrs, onCommand: listeners.onCommand, onError: listeners.onError, 'aria-label': props.label,
      ...tableFloor.value ? { style: [attrs['style'], { minInlineSize: `${tableFloor.value}px` }] } : {},
      lines: props.lines, framed: props.framed, density: props.density, striped: props.striped, overflow: props.overflow,
    }, { default: (scope: { readonly columns: readonly string[] }) => {
      // The columns a person sees, in the order Tabular displays them: moves, pins and hidden columns apply here.
      const shown = displayedColumns(scope.columns)
      return [
      h(parts.Header as Component, null, () => h(parts.HeaderRow as Component, null, () => [
        // The selection control is a box, not text, so its column is never cut off at the cell's edge.
        selectable ? h(parts.ColumnHeader as Component, { key: SELECTION_COLUMN, column: SELECTION_COLUMN, 'data-opus-tabular-overflow': 'wrap' }, selectionHeader) : null,
        ...shown.map(column => h(parts.ColumnHeader as Component, {
          key: column.id, column: column.id, 'data-opus-tabular-align': alignOf(column),
          'data-opus-tabular-overflow': column.overflow, style: { '--opus-tabular-actions': actionCount(column) },
        }, (scope?: { columnState?: unknown }) => heading(column, scope?.columnState))),
      ])),
      h(parts.Body as Component, null, {
        default: ({ row: projected }: { row: TableRow }) => {
          const row = rowsByID.value.get(projected.id)
          if (!row) return []
          return [
            selectable ? h(parts.Cell as Component, { key: SELECTION_COLUMN, column: SELECTION_COLUMN, 'data-opus-tabular-overflow': 'wrap' }, () => h(rowControl, {
              // A single selection's radios take the table's own group name from the DOM binding.
              rowID: row.id, ...selectionMode === 'single' ? {} : { name: 'row' }, value: row.id, 'aria-label': messages.value.selectRow({ name: rowName(row) }),
            })) : null,
            ...shown.map(column => h(parts.Cell as Component, {
              key: column.id,
              column: column.id,
              'data-opus-tabular-align': alignOf(column),
              'data-opus-tabular-numeric': column.type === 'number' ? '' : undefined,
              'data-opus-tabular-overflow': column.overflow,
            }, () => h(CellContent, { column, row, renderCell: slots.cell }))),
          ]
        },
      }),
      ]
    } })),
    pageCount.value > 1 && h(UIPagination, {
      total: total.value,
      itemsPerPage: pageSize.value,
      modelValue: page.value,
      'onUpdate:modelValue': showPage,
    }),
  ])
}
