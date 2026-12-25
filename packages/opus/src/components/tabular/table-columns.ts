import type { TabularCellRecord, TabularColumnDefinition, TabularWireValue } from '@sectile/tabular'
import { computed, type Component } from 'vue'
import type { CalendarGranularity } from '../temporal/temporal.runtime'
import { SELECTION_COLUMN, type TabularFilterKind, type TabularFilterOption } from './tabular.query'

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

export type TableMode = 'table' | 'grid'

/** The props that decide which columns a table has and how wide they are at least. */
export interface TableColumnProps {
  readonly filterPopover?: Component | undefined
  readonly columnMenu?: Component | undefined
  readonly selectionMode?: 'none' | 'single' | 'multiple' | undefined
}

const SORT = Object.freeze(['sort'] as const)
const FILTER = Object.freeze(['filter'] as const)
const BOTH = Object.freeze(['sort', 'filter'] as const)
const NEITHER = Object.freeze([] as const)

/** A column sorts and filters unless it opts out: every comparator and predicate it can name is a built-in one. */
function capabilitiesOf(column: { readonly sortable?: boolean | undefined; readonly filterable?: boolean | undefined }) {
  const sort = column.sortable !== false
  const filter = column.filterable !== false
  return sort ? filter ? BOTH : SORT : filter ? FILTER : NEITHER
}

/** The control that filters a column, and with it the value its filter holds. */
export function filterKindOf(column: Pick<TableColumn, 'type' | 'filterOptions' | 'filterMultiple'>): TabularFilterKind {
  switch (column.type) {
    case 'number': return 'number'
    case 'date': return 'date'
    case 'boolean': return 'toggle'
    default: return column.filterOptions === undefined ? 'text' : column.filterMultiple ? 'multiple' : 'choice'
  }
}

export function readCell(cells: WireCells<TabularCellRecord>, id: string): TabularWireValue {
  return Object.hasOwn(cells, id) ? cells[id] ?? null : null
}

/** The previous list while it names the same ids, so a watcher runs only when they change. */
export function stableIDs(ids: string[], previous?: string[]) {
  return previous?.length === ids.length && ids.every((id, index) => id === previous[index]) ? previous : ids
}

/** A page size that is a whole number of at least one row; 20 without one. */
export function pageSizeOf(size = 20) {
  return Number.isFinite(size) ? Math.max(1, Math.trunc(size)) : 20
}

/** Turns the columns of a table or grid into what Tabular reads: the definitions, the span rules and the least widths. */
export function useTableColumns<ID extends string>(mode: TableMode, columns: () => readonly TableColumn<ID>[], props: TableColumnProps) {
  // The mode is read once, when the component is made: it decides whether the selection column exists.
  const selectable = (props.selectionMode ?? 'none') !== 'none'
  const ids = computed<string[]>(previous => stableIDs(columns().map(column => column.id), previous))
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
  const definitions = computed<readonly TabularColumnDefinition[]>(() => [
    // The selection column leads the table, and it is pinned with any column that is pinned to the start so it stays first.
    ...selectable ? [{ id: SELECTION_COLUMN, size: 48, minSize: 48, ...columns().some(column => column.pin === 'start') ? { initialPin: 'start' as const } : {} }] : [],
    ...columns().map(column => ({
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
  const columnOf = (id: string) => columns().find(column => column.id === id)
  const spanPolicies = {
    equality: Object.fromEntries(columns().map(column => [column.id, (left: TabularWireValue, right: TabularWireValue) => {
      const rule = columnOf(column.id)?.rowSpan
      return typeof rule === 'function' ? rule(left, right) : left === right
    }])),
    colSpan: Object.fromEntries(columns().map(column => [column.id, (row: { readonly id: string; readonly cells: TabularCellRecord }) =>
      columnOf(column.id)?.colSpan?.(row) ?? 1])),
  }
  return { mode, selectable, list: columns, ids, definitions, spanPolicies, actionCount, headerFloor }
}

export type TableColumns<ID extends string> = ReturnType<typeof useTableColumns<ID>>
