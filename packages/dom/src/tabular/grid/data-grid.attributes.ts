import type {
  TabularCellAddress,
  TabularColumnID,
  TabularGroupID,
  TabularGroupStatus,
  TabularRowID,
  TabularSnapshot,
} from '@sectile/tabular'
import { getTabularCellSpan, getTabularGroupStatuses, isTabularCellCovered } from '@sectile/tabular/model'
import type {
  GridDOMCellOptions,
  GridDOMColumnHeaderAttributeOptions,
  GridDOMDetailCellOptions,
  GridDOMDetailDisclosureOptions,
  GridDOMDetailRowOptions,
  GridDOMDisclosureOptions,
  GridDOMGroupTriggerOptions,
  GridDOMEditState,
  GridDOMEditorOptions,
  GridDOMProjection,
  GridDOMRow,
  GridDOMRowOptions,
  GridDOMSortTriggerOptions,
  GridDOMState,
} from './data-grid.contracts.js'
import type { ResolvedTabularHeaderReference, TabularDOMElementIDOptions, TabularHeaderMetrics } from '../tabular.contracts.js'
import {
  type CellStateAttributes,
  cellStateAttributes,
  columnDefinitions,
  currentView,
  detailDisclosureAttributes,
  detailElementID,
  groupTriggerAttributes,
  expandedGroupIDs,
  groupStateAttributes,
  headerElementID,
  headerRowCount,
  loadStateAttributes,
  primarySortDirection,
  resolveHeaderReference,
  rowCountAttribute,
  sortTriggerAttributes,
} from '../projection.js'
import { serverColumnCellStyle, serverColumnLayout, serverHeaderStyle, type ColumnCellRoom, type ColumnLayoutColumns } from '../bindings/column-layout.js'
import { rowSelected } from '../bindings/selection.js'
import { type SpanGroupRows, spanGroupActive } from '../bindings/span-groups.js'

/** A projected row, its index in the projection, its place among siblings, and its absolute zero-based body position. */
export type GridDOMRowLookup = readonly [row: GridDOMRow, index: number, positionInSet: number, setSize: number, position: number]

type GridDOMAttributeValues = Record<string, string | number | undefined>

/** Accessibility attributes a DataGrid or DataTreeGrid connection projects on one part. */
export type TabularGridAttributes = Readonly<Record<string, string | number | undefined>>

/** One immutable profile snapshot and the projection the controller derived from it. */
export interface TabularGridAttributeContext {
  readonly profile: 'data-grid' | 'data-tree-grid'
  readonly snapshot: GridDOMState
  readonly projection: GridDOMProjection
}

// Projected rows and column partitions are immutable owners.
// Each derived index is built once per owner and released with it, so server
// rendering and the mounted connection share O(1) lookups per row or cell.
const gridRowIndexes = new WeakMap<readonly GridDOMRow[], ReadonlyMap<TabularRowID | TabularGroupID, GridDOMRowLookup>>()
const treeRowIndexes = new WeakMap<readonly GridDOMRow[], ReadonlyMap<TabularRowID | TabularGroupID, GridDOMRowLookup>>()
// A detail is found by its parent's ID, apart from the rows, because it has no ID of its own.
const detailIndexes = new WeakMap<readonly GridDOMRow[], ReadonlyMap<TabularRowID, GridDOMRowLookup>>()
const NO_DETAILS: ReadonlyMap<TabularRowID, GridDOMRowLookup> = new Map()
// Keyed by immutable column state and validated by schema revision and the
// partition arrays derived from that state.
const columnIndexes = new WeakMap<TabularSnapshot['state']['columnState'], {
  readonly schemaRevision: number | null
  readonly partitions: readonly (readonly TabularColumnID[])[]
  readonly indexes: ReadonlyMap<TabularColumnID, number>
}>()

/**
 * One lookup per projected row, built once per rows array. A gap advances the absolute position by
 * the rows it stands for, so rows after it keep their place in the whole sequence; it is never
 * registered by ID.
 */
export function projectedGridRows(
  rows: readonly GridDOMRow[],
  tree: boolean,
  offset: number,
): ReadonlyMap<TabularRowID | TabularGroupID, GridDOMRowLookup> {
  const cache = tree ? treeRowIndexes : gridRowIndexes
  const retained = cache.get(rows)
  if (retained !== undefined) return retained
  const lookups = new Map<TabularRowID | TabularGroupID, GridDOMRowLookup>()
  let details: Map<TabularRowID, GridDOMRowLookup> | null = null
  let position = offset
  if (!tree) {
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]!
      if (row.row.kind === 'gap') { position += row.row.count ?? 0; continue }
      if (row.row.kind === 'detail') { (details ??= new Map()).set(row.row.parentRowID, [row, index, 1, 1, position++]); continue }
      lookups.set(row.rowID, [row, index, 1, 1, position++])
    }
  } else {
    const siblingCounts = new Map<TabularGroupID | null, number>()
    // A detail is not a tree node, so it is neither a sibling nor counted among them.
    for (const row of rows) if (row.row.kind !== 'gap' && row.row.kind !== 'detail') siblingCounts.set(row.parentRowID, (siblingCounts.get(row.parentRowID) ?? 0) + 1)
    const siblingPositions = new Map<TabularGroupID | null, number>()
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]!
      if (row.row.kind === 'gap') { position += row.row.count ?? 0; continue }
      if (row.row.kind === 'detail') { (details ??= new Map()).set(row.row.parentRowID, [row, index, 1, 1, position++]); continue }
      const sibling = (siblingPositions.get(row.parentRowID) ?? 0) + 1
      siblingPositions.set(row.parentRowID, sibling)
      lookups.set(row.rowID, [row, index, sibling, siblingCounts.get(row.parentRowID) ?? 1, position++])
    }
  }
  cache.set(rows, lookups)
  detailIndexes.set(rows, details ?? NO_DETAILS)
  return lookups
}

/** The lookup of each open, loaded detail by its parent row's ID; built with `projectedGridRows`. */
export function projectedGridDetails(rows: readonly GridDOMRow[], tree: boolean, offset: number): ReadonlyMap<TabularRowID, GridDOMRowLookup> {
  projectedGridRows(rows, tree, offset)
  return detailIndexes.get(rows) ?? NO_DETAILS
}

/** One-based projected column indexes; a negative index marks a read-only column. */
export function projectedGridColumns(projection: GridDOMProjection, snapshot: TabularSnapshot): ReadonlyMap<TabularColumnID, number> {
  const schemaRevision = snapshot.state.acceptedViewState.kind === 'none' ? null : snapshot.state.columnSchemaRevision
  const partitions = [projection.columns.start, projection.columns.center, projection.columns.end] as const
  const retained = columnIndexes.get(snapshot.state.columnState)
  if (retained !== undefined && retained.schemaRevision === schemaRevision
    && retained.partitions.every((partition, index) => partition === partitions[index])) return retained.indexes
  const editable = new Set<TabularColumnID>()
  for (const column of currentView(snapshot)?.columnSchema.columns ?? []) {
    if (column.capabilities?.includes('edit') === true) editable.add(column.id)
  }
  const indexes = new Map<TabularColumnID, number>()
  let index = 1
  for (const partition of partitions) {
    for (const columnID of partition) indexes.set(columnID, editable.has(columnID) ? index++ : -index++)
  }
  columnIndexes.set(snapshot.state.columnState, { schemaRevision, partitions, indexes })
  return indexes
}

// The visible columns in grid order, built once per immutable partition object: spans ask for it once per cell.
const orderedColumns = new WeakMap<GridDOMProjection['columns'], readonly TabularColumnID[]>()

function orderedColumnIDs(columns: GridDOMProjection['columns']): readonly TabularColumnID[] {
  let ordered = orderedColumns.get(columns)
  if (ordered === undefined) {
    ordered = [...columns.start, ...columns.center, ...columns.end]
    orderedColumns.set(columns, ordered)
  }
  return ordered
}

// The entry cell of an immutable rows array, valid for the column partitions it was found with.
const entryCells = new WeakMap<readonly GridDOMRow[], { readonly columns: GridDOMProjection['columns']; readonly cell: TabularCellAddress | null }>()

/**
 * The cell a grid offers as its one Tab stop while no cell is current: the first cell, in grid order, that the
 * cursor can enter (`canFocusCell`, the test `focus-cell` applies, so the host's `isCellDisabled` is honoured and
 * the stop is never a cell the cursor refuses). Server rendering, the rendered attributes and the connection read
 * this one answer, so all three agree; the connection moves the stop only for what it learns after the cells
 * register (a cell disabled through the `disabled` option, or an entry cell that is not mounted). Null where no
 * cell is enabled. The answer is kept per rows array: the first read asks the host predicate once for each cell up
 * to the first enabled one (at least one call, the scan of a grid with n cells before its first enabled cell is
 * O(n)), and no later read asks again. A predicate whose results change while the rows stay the same takes
 * effect after `forgetGridEntryCell`, which the forced `refresh()` calls. Gaps and details are skipped; the scan
 * reuses the projection's frozen addresses.
 */
export function gridEntryCell(projection: GridDOMProjection): TabularCellAddress | null {
  const retained = entryCells.get(projection.rows)
  if (retained !== undefined && retained.columns === projection.columns) return retained.cell
  let cell: TabularCellAddress | null = null
  scan: for (const row of projection.rows) {
    if (row.row.kind === 'gap' || row.row.kind === 'detail') continue
    for (const address of row.cells) if (projection.canFocusCell(address)) { cell = address; break scan }
  }
  entryCells.set(projection.rows, { columns: projection.columns, cell })
  return cell
}

/** Drops the entry cell kept for the projection's rows, so the next read asks the host predicate again; reading while the cursor is mounted costs nothing. */
export function forgetGridEntryCell(projection: GridDOMProjection): void {
  entryCells.delete(projection.rows)
}

/** The columns a column-spanned cell covers, itself first, from its one-based projected column index. */
export function spannedColumnIDs(projection: GridDOMProjection, columnIndex: number, count: number): readonly TabularColumnID[] {
  const first = Math.abs(columnIndex) - 1
  return orderedColumnIDs(projection.columns).slice(first, first + count)
}

const NO_COLUMNS: readonly TabularColumnID[] = Object.freeze([])
const NO_SIZES: Readonly<Record<TabularColumnID, number>> = Object.freeze({})

const NO_ROOM: ColumnCellRoom = Object.freeze({ before: NO_COLUMNS, fill: false, through: undefined })

/**
 * The room a cell makes up for in a merged grid, which omits the cells a merged cell from an earlier row covers: the
 * columns immediately before it, and all columns up to its own when it ends a row whose cells pinned to the end follow
 * omitted ones (`ColumnCellRoom`). Columns covered by an owner in this row are already part of that owner's width and
 * are not counted. `columnCount` is how many columns the cell spans.
 */
export function omittedColumnRoom(projection: GridDOMProjection, cell: TabularCellAddress, columnIndex: number | undefined, columnCount: number): ColumnCellRoom {
  const covered = columnIndex === undefined || projection.spans.count === 0 ? undefined : projection.spans.cells.get(cell.rowID)
  if (covered === undefined || columnIndex === undefined) return NO_ROOM
  const ordered = orderedColumnIDs(projection.columns)
  const omitted = (index: number): boolean => {
    const span = covered.get(ordered[index]!)
    return span !== undefined && span.owner.rowID !== cell.rowID
  }
  const first = Math.abs(columnIndex) - 1
  const before: TabularColumnID[] = []
  for (let index = first - 1; index >= 0 && omitted(index); index -= 1) before.push(ordered[index]!)
  const pinned = ordered.length - projection.columns.end.length
  if (first < pinned || pinned === 0 || !omitted(pinned - 1)) return { before, fill: false, through: undefined }
  let next = first + columnCount
  while (next < ordered.length && omitted(next)) next += 1
  return { before, fill: first - before.length < pinned, through: next < ordered.length ? undefined : ordered.slice(0, first + columnCount) }
}

export function gridRootAttributes(snapshot: TabularSnapshot, projection: GridDOMProjection, tree: boolean): GridDOMAttributeValues {
  const columns = projection.columns
  return {
    role: tree ? 'treegrid' : 'grid',
    'aria-rowcount': rowCountAttribute(snapshot),
    'aria-colcount': String(columns.start.length + columns.center.length + columns.end.length),
    // The root is the Tab stop only while the grid has no cell to enter: until a cell is current, the entry cell is
    // the stop (`gridEntryCell`), so the controls before the cells stay in the Tab order.
    tabindex: projection.cursor.current === null && gridEntryCell(projection) === null ? 0 : -1,
    // Only a mode that holds several rows says so; `single` is the default of the role and `none` states nothing.
    'aria-multiselectable': projection.selection.mode === 'multiple' ? 'true' : undefined,
    ...loadStateAttributes(snapshot),
  }
}

export function gridColumnHeaderAttributes(
  snapshot: TabularSnapshot,
  resolved: ResolvedTabularHeaderReference,
  idPrefix: string | undefined,
): GridDOMAttributeValues {
  const metric = resolved.metric
  const columnID = metric?.columnID ?? null
  return {
    role: 'columnheader',
    'data-header-node-id': resolved.headerNodeID,
    id: headerElementID(resolved.headerNodeID, idPrefix),
    'aria-rowindex': metric === undefined ? undefined : String(metric.depth + 1),
    'aria-colindex': metric === undefined ? undefined : String(metric.columnIndex),
    'aria-colspan': metric === undefined ? undefined : String(metric.colSpan),
    'aria-rowspan': metric === undefined ? undefined : String(metric.rowSpan),
    'aria-sort': columnID === null ? undefined : primarySortDirection(snapshot, columnID),
  }
}

/** Where a header stands in the header's grid: its columns, and its rows from its depth down; empty while it has neither. */
export function gridHeaderPlacement(metric: TabularHeaderMetrics | undefined): readonly (readonly ['grid-column' | 'grid-row', string])[] {
  return [
    ['grid-column', metric === undefined ? '' : `${metric.columnIndex} / span ${metric.colSpan}`],
    ['grid-row', metric === undefined ? '' : `${metric.depth + 1} / span ${metric.rowSpan}`],
  ]
}

/** The rows a merged group reads: the projection's rows in order, and the cursor's row or a selected row as active. */
export function gridSpanGroupRows(projection: GridDOMProjection): SpanGroupRows {
  const current = projection.cursor.current
  const cursorRowID = current !== null && !('kind' in current) ? current.rowID : null
  return {
    spans: projection.spans,
    rowIDAt: index => projection.rows[index]?.rowID,
    active: rowID => rowID === cursorRowID || rowSelected(projection.rowSelection, rowID),
  }
}

export function gridRowAttributes(
  projection: GridDOMProjection,
  lookup: GridDOMRowLookup | undefined,
  details: {
    readonly tree: boolean
    readonly disabled: boolean | undefined
    readonly headerRows: number
    /** The snapshot's group statuses; only a group row reads them. */
    readonly groupStatuses?: ReadonlyMap<TabularGroupID, TabularGroupStatus> | null
  },
): GridDOMAttributeValues {
  const row = lookup?.[0]
  const { tree, disabled, headerRows } = details
  const hierarchy = tree && lookup !== undefined
  const group = row?.row.kind === 'group' ? groupStateAttributes(details.groupStatuses ?? null, row.row.id) : undefined
  return {
    'data-state': group?.['data-state'],
    'aria-busy': group?.['aria-busy'],
    role: 'row',
    'aria-rowindex': lookup === undefined ? undefined : String(headerRows + lookup[4] + 1),
    'aria-disabled': String(disabled === true),
    // A grid that cannot select states no selection.
    'aria-selected': row?.row.kind === 'leaf' && projection.selection.mode !== 'none' ? String(rowSelected(projection.rowSelection, row.row.id)) : undefined,
    // A row of a merged group states when the group holds the cursor or a selected row, for the stylesheet to paint it.
    'data-span-active': lookup !== undefined && projection.spans.count > 0 && lookup[0].row.kind === 'leaf' && spanGroupActive(gridSpanGroupRows(projection), lookup[0].rowID, lookup[1]) ? '' : undefined,
    'aria-level': hierarchy ? String(lookup[0].depth + 1) : undefined,
    'aria-expanded': hierarchy && lookup[0].row.kind === 'group' ? String(lookup[0].row.expanded) : undefined,
    'aria-posinset': hierarchy ? String(lookup[2]) : undefined,
    'aria-setsize': hierarchy ? String(lookup[3]) : undefined,
  }
}

export function gridCellAttributes(
  projection: GridDOMProjection,
  cell: TabularCellAddress,
  lookup: GridDOMRowLookup | undefined,
  details: {
    readonly columnIndex: number | undefined
    readonly disabled: boolean | undefined
    readonly headerRows: number
    /** The cell's state, from `cellStateAttributes`; omitted, the cell shows none. */
    readonly state?: CellStateAttributes
  },
): GridDOMAttributeValues {
  const row = lookup?.[0]
  const { columnIndex, disabled, headerRows } = details
  const current = projection.cursor.current
  const isCurrent = current !== null && !('kind' in current) && current.rowID === cell.rowID && current.columnID === cell.columnID
  const entry = current === null && disabled !== true ? gridEntryCell(projection) : null
  const isEntry = entry !== null && entry.rowID === cell.rowID && entry.columnID === cell.columnID
  // One comparison while no cell is merged.
  const span = getTabularCellSpan(projection.spans, cell)
  const covered = isTabularCellCovered(span, cell)
  const owned = covered ? null : span
  // `merged` states the span to assistive technology; `visual` only draws it and keeps every cell in the tree.
  const stated = projection.spanSemantics === 'merged' ? owned : null
  // A cell range marks cells; it is selection to assistive technology only where rows are not selectable themselves.
  const inRange = projection.cellRange?.contains(cell) === true
  return {
    ...details.state,
    role: 'gridcell',
    'aria-rowindex': lookup === undefined ? undefined : String(headerRows + lookup[4] + 1),
    'aria-colindex': columnIndex === undefined ? undefined : String(Math.abs(columnIndex)),
    'aria-rowspan': stated !== null && stated.rows > 1 ? String(stated.rows) : undefined,
    'aria-colspan': stated !== null && stated.columns > 1 ? String(stated.columns) : undefined,
    'data-row-span': owned !== null && owned.rows > 1 ? String(owned.rows) : undefined,
    'data-column-span': owned !== null && owned.columns > 1 ? String(owned.columns) : undefined,
    // A covered cell sits in the owner's row (`column`) or under it (`row`); a stylesheet draws it behind the owner.
    'data-covered': span !== null && covered ? span.owner.rowID === cell.rowID ? 'column' : 'row' : undefined,
    'aria-selected': projection.selection.mode === 'none'
      ? projection.cellSelection ? String(inRange) : undefined
      : String(row?.row.kind === 'leaf' && rowSelected(projection.rowSelection, row.row.id)),
    'data-in-range': inRange ? '' : undefined,
    'aria-disabled': String(disabled === true),
    // The current cell is the grid's only Tab stop; without one, the entry cell is, unless it is disabled (the
    // connection then picks the next available cell). `data-current` marks the current cell whether or not
    // focus is in the grid; position is otherwise conveyed by DOM focus alone.
    tabindex: isCurrent || isEntry ? 0 : -1,
    'data-current': isCurrent ? '' : undefined,
    // A row-spanned cell stands for several records and is read-only.
    'aria-readonly': String(row?.row.kind !== 'leaf' || columnIndex === undefined || columnIndex < 0 || covered || (owned !== null && owned.rows > 1)),
  }
}

/**
 * The detail row: a `row` that never carries `aria-expanded`, because the APG treegrid pattern keeps it
 * for rows that control child rows; its disclosure button states that. Its position counts as a row's.
 */
export function gridDetailRowAttributes(
  lookup: GridDOMRowLookup | undefined,
  details: { readonly rowID: TabularRowID; readonly headerRows: number; readonly idPrefix: string | undefined },
): GridDOMAttributeValues {
  return {
    id: detailElementID(details.rowID, details.idPrefix),
    role: 'row',
    'aria-rowindex': lookup === undefined ? undefined : String(details.headerRows + lookup[4] + 1),
  }
}

/** The detail's one `gridcell`: it spans every column and is the cursor's stop on the row. */
export function gridDetailCellAttributes(
  projection: GridDOMProjection,
  rowID: TabularRowID,
  lookup: GridDOMRowLookup | undefined,
  headerRows: number,
): GridDOMAttributeValues {
  const current = projection.cursor.current
  const isCurrent = current !== null && 'kind' in current && current.rowID === rowID
  const columns = projection.columns.start.length + projection.columns.center.length + projection.columns.end.length
  return {
    role: 'gridcell',
    'aria-rowindex': lookup === undefined ? undefined : String(headerRows + lookup[4] + 1),
    'aria-colindex': '1',
    'aria-colspan': columns > 1 ? String(columns) : undefined,
    tabindex: isCurrent ? 0 : -1,
    'data-current': isCurrent ? '' : undefined,
  }
}

export function gridDetailDisclosureAttributes(
  snapshot: TabularSnapshot,
  options: { readonly rowID: TabularRowID; readonly disabled?: boolean; readonly idPrefix?: string | undefined },
): GridDOMAttributeValues {
  return detailDisclosureAttributes(snapshot, { ...options, controls: detailElementID(options.rowID, options.idPrefix) })
}

/**
 * Whether a group row is open as the accepted view shows it, which is what the row's own `aria-expanded`
 * states. The requested expansion leads only while the row is not loaded: a pending or failed request keeps
 * the last good view, so the requested state would contradict the row.
 */
function gridGroupShownOpen(projection: GridDOMProjection, rowID: TabularGroupID): boolean {
  const row = projectedGridRows(projection.rows, true, projection.rowOffset).get(rowID)?.[0].row
  return row?.kind === 'group' ? row.expanded : expandedGroupIDs(projection.expansion.expandedRowIDs).has(rowID)
}

export function gridRowDisclosureAttributes(projection: GridDOMProjection, rowID: TabularGroupID, disabled: boolean | undefined): GridDOMAttributeValues {
  return { 'aria-expanded': String(gridGroupShownOpen(projection, rowID)), 'aria-disabled': String(disabled === true), tabindex: -1 }
}

export function gridEditorAttributes(edit: GridDOMEditState, cell: TabularCellAddress, disabled: boolean | undefined): GridDOMAttributeValues {
  const active = edit.kind === 'editing' && edit.cell.rowID === cell.rowID && edit.cell.columnID === cell.columnID
  return { hidden: active ? undefined : '', tabindex: active && disabled !== true ? 0 : -1 }
}

function layoutColumns(context: TabularGridAttributeContext): ColumnLayoutColumns {
  return { partitions: context.projection.columns, definitions: columnDefinitions(context.snapshot.tabular) }
}

/**
 * Grid or tree-grid root attributes the connection projects, for server rendering and hydration. `columnSizes` are the
 * sizes the connection starts with, such as a user's stored widths.
 */
export function getTabularGridRootAttributes(
  context: TabularGridAttributeContext,
  columnSizes: Readonly<Record<TabularColumnID, number>> = NO_SIZES,
): TabularGridAttributes {
  const snapshot = context.snapshot.tabular
  const layout = serverColumnLayout({ ...layoutColumns(context), sizes: columnSizes }, 'default')
  // The column sizes a client writes once it mounts, so the first paint divides the row as the hydrated one does.
  return Object.freeze({
    ...gridRootAttributes(snapshot, context.projection, context.profile === 'data-tree-grid'),
    'data-column-sizing': layout.sized ? '' : undefined,
    style: layout.style === '' ? undefined : layout.style,
  })
}

/**
 * Header attributes the connection projects, for server rendering and hydration: the visible columns as grid tracks.
 * A stylesheet that lays the header out as a grid, with its rows as `display: contents`, gets every header over its
 * columns whatever the depth of its neighbours.
 */
export function getTabularGridHeaderAttributes(context: TabularGridAttributeContext): TabularGridAttributes {
  return Object.freeze({ style: serverHeaderStyle(layoutColumns(context)) })
}

/** Column header attributes the connection projects, for server rendering and hydration. */
export function getTabularGridColumnHeaderAttributes(context: TabularGridAttributeContext, reference: GridDOMColumnHeaderAttributeOptions): TabularGridAttributes {
  const snapshot = context.snapshot.tabular
  const resolved = resolveHeaderReference(snapshot, reference)
  const metric = resolved.metric
  const span = metric === undefined || metric.columnID !== null ? undefined
    : orderedColumnIDs(context.projection.columns).slice(metric.columnIndex - 1, metric.columnIndex + metric.colSpan - 1)
  const columnID = metric?.columnID ?? span?.[0]
  const size = columnID === undefined ? undefined : serverColumnCellStyle(layoutColumns(context), columnID, span)
  const placement = gridHeaderPlacement(metric).map(([property, value]) => value === '' ? '' : `${property}:${value};`).join('')
  return Object.freeze({
    ...gridColumnHeaderAttributes(snapshot, resolved, reference.idPrefix),
    'data-first-column': metric?.columnIndex === 1 ? '' : undefined,
    style: size === undefined && placement === '' ? undefined : `${size ?? ''}${placement}`,
  })
}

/** Row attributes the connection projects, for server rendering and hydration. */
export function getTabularGridRowAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMRowOptions, 'rowID' | 'disabled'>): TabularGridAttributes {
  const tree = context.profile === 'data-tree-grid'
  const lookup = projectedGridRows(context.projection.rows, tree, context.projection.rowOffset).get(options.rowID)
  return Object.freeze(gridRowAttributes(context.projection, lookup, {
    tree,
    disabled: options.disabled,
    headerRows: headerRowCount(context.snapshot.tabular),
    groupStatuses: getTabularGroupStatuses(context.snapshot.tabular),
  }))
}

/** Cell attributes, including the current-cell Tab stop, for server rendering and hydration. */
export function getTabularGridCellAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMCellOptions, 'cell' | 'disabled' | 'errorDescriptionID'>): TabularGridAttributes {
  const projection = context.projection
  const lookup = projectedGridRows(projection.rows, context.profile === 'data-tree-grid', projection.rowOffset).get(options.cell.rowID)
  const columnIndex = projectedGridColumns(projection, context.snapshot.tabular).get(options.cell.columnID)
  const attributes = gridCellAttributes(projection, options.cell, lookup, {
    columnIndex,
    disabled: options.disabled,
    headerRows: headerRowCount(context.snapshot.tabular),
    state: cellStateAttributes(context.snapshot.tabular, options.cell, options.errorDescriptionID),
  })
  const columnSpan = attributes['data-column-span']
  return Object.freeze({
    ...attributes,
    'data-first-column': columnIndex !== undefined && Math.abs(columnIndex) === 1 ? '' : undefined,
    style: serverColumnCellStyle(
      layoutColumns(context),
      options.cell.columnID,
      columnSpan === undefined || columnIndex === undefined ? undefined : spannedColumnIDs(projection, columnIndex, Number(columnSpan)),
      projection.spanSemantics === 'merged' ? omittedColumnRoom(projection, options.cell, columnIndex, Number(columnSpan ?? 1)) : undefined,
    ),
  })
}

/** Sort trigger attributes the connection projects, for server rendering and hydration. */
export function getTabularGridSortTriggerAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMSortTriggerOptions, 'columnID'>): TabularGridAttributes {
  return Object.freeze(sortTriggerAttributes(context.snapshot.tabular, options.columnID))
}

/** Group trigger attributes the connection projects, for server rendering and hydration. */
export function getTabularGridGroupTriggerAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMGroupTriggerOptions, 'columnID'>): TabularGridAttributes {
  return Object.freeze(groupTriggerAttributes(context.snapshot.tabular, options.columnID))
}

/** Tree-grid row disclosure attributes the connection projects, for server rendering and hydration. */
export function getTabularGridRowDisclosureAttributes(context: TabularGridAttributeContext, options: GridDOMDisclosureOptions): TabularGridAttributes {
  return Object.freeze(gridRowDisclosureAttributes(context.projection, options.rowID, options.disabled))
}

/** Detail row attributes the connection projects, for server rendering and hydration. */
export function getTabularGridDetailRowAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMDetailRowOptions, 'rowID'> & TabularDOMElementIDOptions): TabularGridAttributes {
  const projection = context.projection
  const lookup = projectedGridDetails(projection.rows, context.profile === 'data-tree-grid', projection.rowOffset).get(options.rowID)
  return Object.freeze(gridDetailRowAttributes(lookup, { rowID: options.rowID, headerRows: headerRowCount(context.snapshot.tabular), idPrefix: options.idPrefix }))
}

/** Detail cell attributes, including the cursor's Tab stop, for server rendering and hydration. */
export function getTabularGridDetailCellAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMDetailCellOptions, 'rowID'>): TabularGridAttributes {
  const projection = context.projection
  const lookup = projectedGridDetails(projection.rows, context.profile === 'data-tree-grid', projection.rowOffset).get(options.rowID)
  return Object.freeze(gridDetailCellAttributes(projection, options.rowID, lookup, headerRowCount(context.snapshot.tabular)))
}

/** Detail disclosure attributes the connection projects, for server rendering and hydration. */
export function getTabularGridDetailDisclosureAttributes(context: TabularGridAttributeContext, options: GridDOMDetailDisclosureOptions & TabularDOMElementIDOptions): TabularGridAttributes {
  return Object.freeze(gridDetailDisclosureAttributes(context.snapshot.tabular, options))
}

/** Editor visibility and Tab stop the connection projects, for server rendering and hydration. */
export function getTabularGridEditorAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMEditorOptions, 'cell' | 'disabled'>): TabularGridAttributes {
  return Object.freeze(gridEditorAttributes(context.snapshot.edit, options.cell, options.disabled))
}
