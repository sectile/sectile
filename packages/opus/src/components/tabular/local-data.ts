import { createTabularComparators, createTabularPredicates } from '@sectile/tabular/policies'
import { createClientTabularSource } from '@sectile/tabular/source'
import type { TabularAccessState, TabularCellRecord, TabularRequest, TabularWireValue } from '@sectile/tabular'
import { useDataGrid, type DataGridCommand, type DataGridError } from '@sectile/vue/data-grid'
import { useDataTable, type DataTableCommand, type DataTableError } from '@sectile/vue/data-table'
import { computed, defineComponent, h, ref, watch, type Component, type PropType, type VNodeChild } from 'vue'
import UIPagination from '../navigation/UIPagination.vue'
import { createUIDataGridComponents, createUIDataTableComponents } from './tabular.components'

export interface TableColumn<ID extends string = string> {
  id: ID
  label: string
  align?: 'start' | 'center' | 'end'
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

export interface LocalDataProps<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> {
  label: string
  data: TableData<Cells, ID>
  pageSize?: number | undefined
}

// The Vue root rethrows an error when no error listener is attached.
export interface LocalDataGridProps<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> extends LocalDataProps<Cells, ID> {
  /** `visual` (default) draws a merged cell and keeps every cell in the accessibility tree; `merged` states it with ARIA. */
  'spanSemantics'?: 'visual' | 'merged'
  'onCommand'?: (command: DataGridCommand) => void
  'onError'?: (error: DataGridError) => void
}

export interface LocalDataTableProps<Cells extends WireCells<Cells>, ID extends ColumnID<Cells>> extends LocalDataProps<Cells, ID> {
  'onCommand'?: (command: DataTableCommand) => void
  'onError'?: (error: DataTableError) => void
}

type LocalDataMode = 'table' | 'grid'
type LocalDataListeners<Mode extends LocalDataMode> = Mode extends 'table'
  ? { readonly onCommand: ((command: DataTableCommand) => void) | undefined; readonly onError: ((error: DataTableError) => void) | undefined }
  : { readonly onCommand: ((command: DataGridCommand) => void) | undefined; readonly onError: ((error: DataGridError) => void) | undefined }

// The local client source executes every built-in comparator and predicate, so every column declares both.
const LOCAL_CAPABILITIES = Object.freeze(['sort', 'filter'] as const)
const LOCAL_POLICIES = Object.freeze({ comparators: createTabularComparators(), predicates: createTabularPredicates() })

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
  const columns = computed(() => props.data.columns.map(column => ({
    id: column.id,
    capabilities: LOCAL_CAPABILITIES,
    ...(column.rowSpan ? { rowSpan: { kind: 'equal-adjacent' as const, ...(typeof column.rowSpan === 'function' ? { equality: column.id } : {}) } } : {}),
    ...(column.colSpan ? { colSpan: { kind: 'policy' as const, policy: column.id } } : {}),
  })))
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

  // The client source slices, sorts, filters and rejects duplicate row IDs. Cells render from the
  // reactive rows, so the source is rebuilt per request from the current rows.
  function resolve(request: TabularRequest) {
    const result = createClientTabularSource<TableRow<Cells>>({
      records: props.data.rows,
      columnSchema: { revision: request.columnSchemaRevision, columns: columns.value, headers: [] },
      getRowID: row => row.id,
      getValue: (row, column) => readCell(row.cells, column),
      cellMaterialization: 'access-range',
      policies: LOCAL_POLICIES,
    }).resolve(request)
    if (!result.ok) throw new Error(`Tabular source: ${result.error.code}`)
    return { ...result.value, viewRevision: request.requestID }
  }

  function source(request: TabularRequest) {
    queried.value = Object.values(request.query).some(descriptors => descriptors.length > 0)
    return resolve(request)
  }
  const access = { kind: 'page', page: 1, itemsPerPage: pageSize.value, cursor: null } as const
  const defaultAccessState = { ...access, visibleRowCount: null, pagination: null } satisfies TabularAccessState
  const initialView = rowsByID.value.size === rowIDs.value.length ? resolve({
    protocolVersion: 1, requestID: 1, sourceGeneration: 0, queryRevision: 0, expansionRevision: 0, columnSchemaRevision: 0,
    query: { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }, expansion: [], access,
  }) : undefined
  const options = { source, defaultAccessState, spanPolicies, ...(initialView === undefined ? {} : { initialView }) }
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
  const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))
  function showPage(next: number) {
    view.dispatch({ type: 'set-access', accessState: { kind: 'page', page: next, itemsPerPage: pageSize.value, visibleRowCount: null, pagination: null } })
  }
  watch([pageSize, rowIDs, columnIDs], ([size], [previousSize]) => {
    // The owner rejects a page past the end, so removed rows move the page back first.
    const next = Math.min(page.value, Math.max(1, Math.ceil(props.data.rows.length / size)))
    if (size !== previousSize || next !== page.value) showPage(next)
    else view.reload()
  })
  watch(() => queried.value ? props.data.rows : undefined, (rows, previous) => {
    if (rows && previous) view.reload()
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
        return renderCell?.({ row, column, columnID: column.id, value } as TableCell<Cells, ID>) ?? formatValue(value)
      }
    },
  })

  return () => h(parts.Provider as Component, null, () => [
    h(parts.Root as Component, {
      ...attrs, onCommand: listeners.onCommand, onError: listeners.onError, 'aria-label': props.label,
    }, () => [
      h(parts.Header as Component, null, () => h(parts.HeaderRow as Component, null, () => props.data.columns.map(column =>
        h(parts.ColumnHeader as Component, { key: column.id, column: column.id, 'data-opus-tabular-align': column.align }, () => column.label)))),
      h(parts.Body as Component, null, {
        default: ({ row: projected }: { row: TableRow }) => {
          const row = rowsByID.value.get(projected.id)
          if (!row) return []
          return props.data.columns.map(column => h(parts.Cell as Component, {
            key: column.id,
            column: column.id,
            'data-opus-tabular-align': column.align,
          }, () => h(CellContent, { column, row, renderCell: slots.cell })))
        },
      }),
    ]),
    pageCount.value > 1 && h(UIPagination, {
      total: total.value,
      itemsPerPage: pageSize.value,
      modelValue: page.value,
      'onUpdate:modelValue': showPage,
    }),
  ])
}
