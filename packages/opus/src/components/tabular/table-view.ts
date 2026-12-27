import type { TabularCellRecord, TabularQueryValue, TabularRowSelection, TabularWireValue } from '@sectile/tabular'
import { getTabularCellValue } from '@sectile/tabular/model'
import { computed, defineComponent, h, type Component, type PropType, type VNodeChild } from 'vue'
import type { Density } from '../../styles/theme.runtime'
import { useMessages } from '../shared/opus.messages'
import { filterKindOf, type TableCell, type TableColumn, type TableColumns, type TableRow, type WireCells } from './table-columns'
import { readColumnPartitions, readFilters, SELECTION_COLUMN, type TabularFilterController, type TabularProjectionController } from './tabular.query'
import { tabularMessages, type TabularSelectionAnnouncement } from './tabular.messages'
import UITabularFilterSummary from './UITabularFilterSummary.vue'

/** What every table and grid made from column definitions takes, wherever its rows come from. */
export interface TableViewProps<Cells extends WireCells<Cells>> {
  label: string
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
  /** Sets the density of the table, its rows and its controls, where it is another one than that of the theme. */
  density?: Density | undefined
  /** Tints every other row, which helps the eye follow a wide row. */
  striped?: boolean | undefined
  /** The default for every column: `ellipsis` (the default) cuts off text that does not fit; `wrap` lets it use more lines. */
  overflow?: 'ellipsis' | 'wrap' | undefined
}

/** The parts of a table or grid the view renders; a grid names its row control apart from the cell controls. */
export interface TableViewParts {
  readonly Provider: unknown
  readonly Root: unknown
  readonly Header: unknown
  readonly HeaderRow: unknown
  readonly ColumnHeader: unknown
  readonly SortTrigger: unknown
  readonly Body: unknown
  readonly Cell: unknown
  readonly BulkSelectionControl: unknown
  readonly SelectionControl?: unknown
  readonly RowSelectionControl?: unknown
}

export interface TableViewOptions<Cells extends WireCells<Cells>, ID extends string> {
  readonly props: TableViewProps<Cells>
  readonly columns: TableColumns<ID>
  /** Falls through to the table root. */
  readonly attrs: Record<string, unknown>
  readonly slots: { readonly cell?: (scope: TableCell<Cells, ID>) => VNodeChild }
  /** Read at render, so the root sees whether an error listener is attached. */
  readonly listeners: { readonly onCommand: unknown; readonly onError: unknown }
  /** The words of a selection gesture. */
  readonly announceSelection: (announcement: TabularSelectionAnnouncement) => string
  readonly controller: { readonly snapshot: { readonly value: unknown } }
  readonly parts: TableViewParts
  /** The row that a projected row shows, or undefined for one that is gone. */
  readonly rowOf: (row: TableRow) => TableRow<Cells> | undefined
  /** The buttons beside the active filters; without any and without filters there is no toolbar. */
  readonly actions?: () => VNodeChild[]
  readonly pager: () => VNodeChild
}

function formatValue(value: TabularWireValue) {
  if (value === null) return ''
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

/** The data columns a person can see, in the order Tabular displays them; the selection column holds no data. */
export function readVisibleColumns(controller: unknown): string[] {
  const { start, center, end } = readColumnPartitions(controller as TabularProjectionController)
  return [...start, ...center, ...end].filter(id => id !== SELECTION_COLUMN)
}

/** The controlled row selection of a table that is given a list of ids: it follows the list, and the owner applies a change. */
export function selectedRows(selected: () => readonly string[] | undefined) {
  return computed<TabularRowSelection>({ get: () => ({ kind: 'explicit-rows' as const, rowIDs: selected() ?? [] }), set: (_next: TabularRowSelection) => {} })
}

/** Renders a table or grid from its column definitions: the toolbar, the headers, the rows and the pager. */
export function useTableView<Cells extends WireCells<Cells>, ID extends string>(
  { props, columns, attrs, slots, listeners, announceSelection, controller: view, parts, rowOf, actions, pager }: TableViewOptions<Cells, ID>,
) {
  const { mode, selectable, actionCount, headerFloor } = columns
  const selectionMode = props.selectionMode ?? 'none'
  const messages = useMessages('tabular', tabularMessages)
  const controller = view as unknown as TabularFilterController
  const rowControl = (mode === 'table' ? parts.SelectionControl : parts.RowSelectionControl) as Component
  const labels = computed(() => Object.fromEntries(columns.list().map(column => [column.id, column.label])))
  const columnsByID = computed(() => new Map<string, TableColumn<ID>>(columns.list().map(column => [column.id, column])))
  /** The data columns among Tabular's visible column ids; the selection column and ids the data no longer has fall away. */
  const displayedColumns = (ids: readonly string[]) => ids.flatMap(id => {
    const column = columnsByID.value.get(id)
    return column === undefined ? [] : [column]
  })
  /** The words of a filter chip: a choice reads as its option's label, and every other value as the summary words it. */
  function filterText({ columnID, value }: { readonly columnID: string | null; readonly value: TabularQueryValue }): string | null {
    const options = columnID === null ? undefined : columnsByID.value.get(columnID)?.filterOptions
    if (options === undefined) return null
    const labelOf = (entry: TabularQueryValue) => options.find(option => option.value === entry)?.label ?? String(entry)
    return Array.isArray(value) ? value.map(labelOf).join(', ') : typeof value === 'string' ? labelOf(value) : null
  }
  /**
   * A table lays its columns out by one fixed layout, so without a floor a narrow frame squeezes every column
   * to nothing; the table keeps the width its columns need and its scroll region scrolls instead.
   */
  const tableFloor = computed(() => mode === 'table'
    ? (selectable ? 48 : 0) + displayedColumns(readVisibleColumns(view)).reduce((sum, column) => sum + Math.max(column.size ?? 0, headerFloor(column)), 0)
    : 0)
  const alignOf = (column: TableColumn<ID>) => column.align ?? (column.type === 'number' ? 'end' : undefined)

  const CellContent = defineComponent({
    props: {
      row: { type: Object as PropType<TableRow<Cells>>, required: true },
      column: { type: Object as PropType<TableColumn<ID>>, required: true },
      renderCell: Function as PropType<((scope: TableCell<Cells, ID>) => VNodeChild) | undefined>,
    },
    setup(cell) {
      return () => {
        const { row, column, renderCell } = cell
        const value = getTabularCellValue(row.cells, column.id)
        const content = renderCell?.({ row, column, columnID: column.id, value } as TableCell<Cells, ID>) ?? formatValue(value)
        // An empty value renders nothing on the server, so the client must not expect a text node there: a
        // component whose root is an empty text vnode leaves its cell with fewer child nodes than the vdom.
        return content === '' ? null : content
      }
    },
  })

  function heading(column: TableColumn<ID>, columnState: unknown) {
    const filters = readFilters(view.snapshot.value)
    const controls: VNodeChild[] = []
    if (column.sortable !== false) controls.push(h(parts.SortTrigger as Component, { column: column.id, 'aria-label': messages.value.sort(column.label) }))
    if (props.filterPopover && column.filterable !== false) {
      controls.push(h(props.filterPopover, {
        label: messages.value.filterColumn(column.label), columnLabel: column.label, controller, column: column.id, kind: filterKindOf(column),
        ...column.filterOptions === undefined ? {} : { options: column.filterOptions },
        ...column.filterGranularity === undefined ? {} : { granularity: column.filterGranularity },
      }))
    }
    if (props.columnMenu && columnState !== undefined) {
      controls.push(h(props.columnMenu, {
        column: column.id, label: column.label, controller,
        sortable: column.sortable !== false,
        filtered: filters.some(filter => filter.columnID === column.id),
        groupable: false,
      }))
    }
    if (controls.length === 0) return column.label
    return h('div', { class: 'opus-tabular-heading' }, [
      h('span', { class: 'opus-tabular-heading__label' }, column.label),
      h('span', { class: 'opus-tabular-heading__actions' }, controls),
    ])
  }

  const rowName = (row: TableRow<Cells>) => formatValue(getTabularCellValue(row.cells, columns.list()[0]?.id ?? '')) || row.id
  const selectionHeader = () => selectionMode === 'multiple'
    ? h(parts.BulkSelectionControl as Component, { target: { kind: 'visible-rows' }, 'aria-label': messages.value.selectPage })
    : h('span', { class: 'opus-tabular-visually-hidden' }, messages.value.selectionColumn)

  function toolbar() {
    const buttons = actions?.() ?? []
    if (!props.filterPopover && buttons.length === 0) return null
    return h('div', { class: 'opus-tabular-toolbar' }, [
      props.filterPopover ? h(UITabularFilterSummary, { controller, labels: labels.value, format: filterText }) : null,
      h('span', { class: 'opus-tabular-toolbar__actions' }, buttons),
    ])
  }

  return () => h(parts.Provider as Component, null, () => [
    toolbar(),
    // The table scrolls inside its own region, so a table wider than its frame never carries the toolbar or the pagination away.
    h('div', { 'data-opus-tabular-scroll': '', 'tabindex': 0, 'role': 'region', 'aria-label': messages.value.scrollRegion(props.label) }, h(parts.Root as Component, {
      announceSelection, ...attrs, onCommand: listeners.onCommand, onError: listeners.onError, 'aria-label': props.label,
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
            const row = rowOf(projected)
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
    pager(),
  ])
}
