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
  GridDOMDisclosureOptions,
  GridDOMEditState,
  GridDOMEditorOptions,
  GridDOMProjection,
  GridDOMRow,
  GridDOMRowOptions,
  GridDOMSortTriggerOptions,
  GridDOMState,
} from './data-grid.contracts.js'
import type { ResolvedTabularHeaderReference } from '../tabular.contracts.js'
import {
  type CellStateAttributes,
  cellStateAttributes,
  currentView,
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
import { rowSelected } from '../bindings/selection.js'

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
  let position = offset
  if (!tree) {
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]!
      if (row.row.kind === 'gap') { position += row.row.count ?? 0; continue }
      lookups.set(row.rowID, [row, index, 1, 1, position++])
    }
  } else {
    const siblingCounts = new Map<TabularGroupID | null, number>()
    for (const row of rows) if (row.row.kind !== 'gap') siblingCounts.set(row.parentRowID, (siblingCounts.get(row.parentRowID) ?? 0) + 1)
    const siblingPositions = new Map<TabularGroupID | null, number>()
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]!
      if (row.row.kind === 'gap') { position += row.row.count ?? 0; continue }
      const sibling = (siblingPositions.get(row.parentRowID) ?? 0) + 1
      siblingPositions.set(row.parentRowID, sibling)
      lookups.set(row.rowID, [row, index, sibling, siblingCounts.get(row.parentRowID) ?? 1, position++])
    }
  }
  cache.set(rows, lookups)
  return lookups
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

/** The columns a column-spanned cell covers, itself first, from its one-based projected column index. */
export function spannedColumnIDs(projection: GridDOMProjection, columnIndex: number, count: number): readonly TabularColumnID[] {
  const first = Math.abs(columnIndex) - 1
  return [...projection.columns.start, ...projection.columns.center, ...projection.columns.end].slice(first, first + count)
}

const NO_COLUMNS: readonly TabularColumnID[] = Object.freeze([])

/**
 * The columns immediately before a cell that a merged cell from an earlier row covers. A merged grid
 * omits them, so the cell leaves their room. Columns covered by an owner in this row are already part
 * of that owner's width and are not counted.
 */
export function omittedColumnIDsBefore(projection: GridDOMProjection, rowID: TabularRowID, columnIndex: number | undefined): readonly TabularColumnID[] {
  const covered = columnIndex === undefined || projection.spans.count === 0 ? undefined : projection.spans.cells.get(rowID)
  if (covered === undefined || columnIndex === undefined) return NO_COLUMNS
  const ordered = [...projection.columns.start, ...projection.columns.center, ...projection.columns.end]
  const lead: TabularColumnID[] = []
  for (let index = Math.abs(columnIndex) - 2; index >= 0; index -= 1) {
    const span = covered.get(ordered[index]!)
    if (span === undefined || span.owner.rowID === rowID) break
    lead.push(ordered[index]!)
  }
  return lead
}

export function gridRootAttributes(snapshot: TabularSnapshot, projection: GridDOMProjection, tree: boolean): GridDOMAttributeValues {
  const columns = projection.columns
  return {
    role: tree ? 'treegrid' : 'grid',
    'aria-rowcount': rowCountAttribute(snapshot),
    'aria-colcount': String(columns.start.length + columns.center.length + columns.end.length),
    // Without a current cell the root is the grid's single Tab stop; the
    // connection forwards that focus to the first available cell.
    tabindex: projection.cursor.current === null ? 0 : -1,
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
  const isCurrent = current !== null && current.rowID === cell.rowID && current.columnID === cell.columnID
  // One comparison while no cell is merged.
  const span = getTabularCellSpan(projection.spans, cell)
  const covered = isTabularCellCovered(span, cell)
  const owned = covered ? null : span
  // `merged` states the span to assistive technology; `visual` only draws it and keeps every cell in the tree.
  const stated = projection.spanSemantics === 'merged' ? owned : null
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
    'aria-selected': projection.selection.mode === 'none' ? undefined : String(row?.row.kind === 'leaf' && rowSelected(projection.rowSelection, row.row.id)),
    'aria-disabled': String(disabled === true),
    // The current cell is the grid's only Tab stop; without one, the root is. `data-current` marks it
    // whether or not focus is in the grid; position is otherwise conveyed by DOM focus alone.
    tabindex: isCurrent ? 0 : -1,
    'data-current': isCurrent ? '' : undefined,
    // A row-spanned cell stands for several records and is read-only.
    'aria-readonly': String(row?.row.kind !== 'leaf' || columnIndex === undefined || columnIndex < 0 || covered || (owned !== null && owned.rows > 1)),
  }
}

export function gridRowDisclosureAttributes(projection: GridDOMProjection, rowID: TabularGroupID, disabled: boolean | undefined): GridDOMAttributeValues {
  return { 'aria-expanded': String(expandedGroupIDs(projection.expansion.expandedRowIDs).has(rowID)), 'aria-disabled': String(disabled === true) }
}

export function gridEditorAttributes(edit: GridDOMEditState, cell: TabularCellAddress, disabled: boolean | undefined): GridDOMAttributeValues {
  const active = edit.kind === 'editing' && edit.cell.rowID === cell.rowID && edit.cell.columnID === cell.columnID
  return { hidden: active ? undefined : '', tabindex: active && disabled !== true ? 0 : -1 }
}

/** Grid or tree-grid root attributes the connection projects, for server rendering and hydration. */
export function getTabularGridRootAttributes(context: TabularGridAttributeContext): TabularGridAttributes {
  return Object.freeze(gridRootAttributes(context.snapshot.tabular, context.projection, context.profile === 'data-tree-grid'))
}

/** Column header attributes the connection projects, for server rendering and hydration. */
export function getTabularGridColumnHeaderAttributes(context: TabularGridAttributeContext, reference: GridDOMColumnHeaderAttributeOptions): TabularGridAttributes {
  const snapshot = context.snapshot.tabular
  return Object.freeze(gridColumnHeaderAttributes(snapshot, resolveHeaderReference(snapshot, reference), reference.idPrefix))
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
  return Object.freeze(gridCellAttributes(projection, options.cell, lookup, {
    columnIndex,
    disabled: options.disabled,
    headerRows: headerRowCount(context.snapshot.tabular),
    state: cellStateAttributes(context.snapshot.tabular, options.cell, options.errorDescriptionID),
  }))
}

/** Sort trigger attributes the connection projects, for server rendering and hydration. */
export function getTabularGridSortTriggerAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMSortTriggerOptions, 'columnID'>): TabularGridAttributes {
  return Object.freeze(sortTriggerAttributes(context.snapshot.tabular, options.columnID))
}

/** Tree-grid row disclosure attributes the connection projects, for server rendering and hydration. */
export function getTabularGridRowDisclosureAttributes(context: TabularGridAttributeContext, options: GridDOMDisclosureOptions): TabularGridAttributes {
  return Object.freeze(gridRowDisclosureAttributes(context.projection, options.rowID, options.disabled))
}

/** Editor visibility and Tab stop the connection projects, for server rendering and hydration. */
export function getTabularGridEditorAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMEditorOptions, 'cell' | 'disabled'>): TabularGridAttributes {
  return Object.freeze(gridEditorAttributes(context.snapshot.edit, options.cell, options.disabled))
}
