import type {
  TabularCellAddress,
  TabularColumnID,
  TabularGroupID,
  TabularRowID,
  TabularSnapshot,
} from '@sectile/tabular';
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
} from './data-grid.contracts.js';
import type { ResolvedTabularHeaderReference } from '../tabular.contracts.js';
import {
  currentView,
  expandedGroupIDs,
  headerElementID,
  resolveHeaderReference,
  sortTriggerAttributes,
} from '../projection.js';
import { rowSelected } from '../bindings/selection.js';

export type GridDOMRowLookup = readonly [row: GridDOMRow, index: number, positionInSet: number, setSize: number];

type GridDOMAttributeValues = Record<string, string | number | undefined>;

/** Accessibility attributes a DataGrid or DataTreeGrid connection projects on one part. */
export type TabularGridAttributes = Readonly<Record<string, string | number | undefined>>;

/** One immutable profile snapshot and the projection the controller derived from it. */
export interface TabularGridAttributeContext {
  readonly profile: 'data-grid' | 'data-tree-grid';
  readonly snapshot: GridDOMState;
  readonly projection: GridDOMProjection;
}

// Projected rows and column partitions are immutable owners.
// Each derived index is built once per owner and released with it, so server
// rendering and the mounted connection share O(1) lookups per row or cell.
const gridRowIndexes = new WeakMap<readonly GridDOMRow[], ReadonlyMap<TabularRowID | TabularGroupID, GridDOMRowLookup>>();
const treeRowIndexes = new WeakMap<readonly GridDOMRow[], ReadonlyMap<TabularRowID | TabularGroupID, GridDOMRowLookup>>();
// Keyed by immutable column state and validated by schema revision and the
// partition arrays derived from that state.
const columnIndexes = new WeakMap<TabularSnapshot['state']['columnState'], {
  readonly schemaRevision: number | null;
  readonly partitions: readonly (readonly TabularColumnID[])[];
  readonly indexes: ReadonlyMap<TabularColumnID, number>;
}>();

export function projectedGridRows(
  rows: readonly GridDOMRow[],
  tree: boolean,
): ReadonlyMap<TabularRowID | TabularGroupID, GridDOMRowLookup> {
  const cache = tree ? treeRowIndexes : gridRowIndexes;
  const retained = cache.get(rows);
  if (retained !== undefined) return retained;
  const lookups = new Map<TabularRowID | TabularGroupID, GridDOMRowLookup>();
  if (!tree) {
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]!;
      lookups.set(row.rowID, [row, index, 1, 1]);
    }
  } else {
    const siblingCounts = new Map<TabularGroupID | null, number>();
    for (const row of rows) siblingCounts.set(row.parentRowID, (siblingCounts.get(row.parentRowID) ?? 0) + 1);
    const siblingPositions = new Map<TabularGroupID | null, number>();
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]!;
      const position = (siblingPositions.get(row.parentRowID) ?? 0) + 1;
      siblingPositions.set(row.parentRowID, position);
      lookups.set(row.rowID, [row, index, position, siblingCounts.get(row.parentRowID) ?? 1]);
    }
  }
  cache.set(rows, lookups);
  return lookups;
}

/** One-based projected column indexes; a negative index marks a read-only column. */
export function projectedGridColumns(projection: GridDOMProjection, snapshot: TabularSnapshot): ReadonlyMap<TabularColumnID, number> {
  const schemaRevision = snapshot.state.acceptedViewState.kind === 'none' ? null : snapshot.state.columnSchemaRevision;
  const partitions = [projection.columns.start, projection.columns.center, projection.columns.end] as const;
  const retained = columnIndexes.get(snapshot.state.columnState);
  if (retained !== undefined && retained.schemaRevision === schemaRevision
    && retained.partitions.every((partition, index) => partition === partitions[index])) return retained.indexes;
  const editable = new Set<TabularColumnID>();
  for (const column of currentView(snapshot)?.columnSchema.columns ?? []) {
    if (column.capabilities?.includes('edit') === true) editable.add(column.id);
  }
  const indexes = new Map<TabularColumnID, number>();
  let index = 1;
  for (const partition of partitions) {
    for (const columnID of partition) indexes.set(columnID, editable.has(columnID) ? index++ : -index++);
  }
  columnIndexes.set(snapshot.state.columnState, { schemaRevision, partitions, indexes });
  return indexes;
}

export function gridRootAttributes(snapshot: TabularSnapshot, projection: GridDOMProjection, tree: boolean): GridDOMAttributeValues {
  const view = currentView(snapshot);
  const columns = projection.columns;
  return {
    role: tree ? 'treegrid' : 'grid',
    'aria-rowcount': String(view?.visibleRowCount.kind === 'known' ? view.visibleRowCount.value : projection.rows.length),
    'aria-colcount': String(columns.start.length + columns.center.length + columns.end.length),
    // Without a current cell the root is the grid's single Tab stop; the
    // connection forwards that focus to the first available cell.
    tabindex: projection.cursor.current === null ? 0 : -1,
  };
}

export function gridColumnHeaderAttributes(
  snapshot: TabularSnapshot,
  resolved: ResolvedTabularHeaderReference,
  idPrefix: string | undefined,
): GridDOMAttributeValues {
  const metric = resolved.metric;
  const columnID = metric?.columnID ?? null;
  return {
    role: 'columnheader',
    'data-header-node-id': resolved.headerNodeID,
    id: headerElementID(resolved.headerNodeID, idPrefix),
    'aria-colindex': metric === undefined ? undefined : String(metric.columnIndex),
    'aria-colspan': metric === undefined ? undefined : String(metric.colSpan),
    'aria-rowspan': metric === undefined ? undefined : String(metric.rowSpan),
    'aria-sort': columnID === null ? undefined : snapshot.state.query.sort.find((entry) => entry.columnID === columnID)?.direction,
  };
}

export function gridRowAttributes(
  projection: GridDOMProjection,
  lookup: GridDOMRowLookup | undefined,
  tree: boolean,
  disabled: boolean | undefined,
): GridDOMAttributeValues {
  const row = lookup?.[0];
  const hierarchy = tree && lookup !== undefined;
  return {
    role: 'row',
    'aria-rowindex': lookup === undefined ? undefined : String(lookup[1] + 1),
    'aria-disabled': String(disabled === true),
    'aria-selected': row?.row.kind === 'leaf' ? String(rowSelected(projection.rowSelection, row.row.id)) : undefined,
    'aria-level': hierarchy ? String(lookup[0].depth + 1) : undefined,
    'aria-expanded': hierarchy && lookup[0].row.kind === 'group' ? String(lookup[0].row.expanded) : undefined,
    'aria-posinset': hierarchy ? String(lookup[2]) : undefined,
    'aria-setsize': hierarchy ? String(lookup[3]) : undefined,
  };
}

export function gridCellAttributes(
  projection: GridDOMProjection,
  cell: TabularCellAddress,
  lookup: GridDOMRowLookup | undefined,
  columnIndex: number | undefined,
  disabled: boolean | undefined,
): GridDOMAttributeValues {
  const row = lookup?.[0];
  const current = projection.cursor.current;
  return {
    role: 'gridcell',
    'aria-rowindex': lookup === undefined ? undefined : String(lookup[1] + 1),
    'aria-colindex': columnIndex === undefined ? undefined : String(Math.abs(columnIndex)),
    'aria-selected': String(row?.row.kind === 'leaf' && rowSelected(projection.rowSelection, row.row.id)),
    'aria-disabled': String(disabled === true),
    // The current cell is the grid's only Tab stop; without one, the root is.
    tabindex: current !== null && current.rowID === cell.rowID && current.columnID === cell.columnID ? 0 : -1,
    'aria-readonly': String(row?.row.kind !== 'leaf' || columnIndex === undefined || columnIndex < 0),
  };
}

export function gridRowDisclosureAttributes(projection: GridDOMProjection, rowID: TabularGroupID, disabled: boolean | undefined): GridDOMAttributeValues {
  return { 'aria-expanded': String(expandedGroupIDs(projection.expansion.expandedRowIDs).has(rowID)), 'aria-disabled': String(disabled === true) };
}

export function gridEditorAttributes(edit: GridDOMEditState, cell: TabularCellAddress, disabled: boolean | undefined): GridDOMAttributeValues {
  const active = edit.kind === 'editing' && edit.cell.rowID === cell.rowID && edit.cell.columnID === cell.columnID;
  return { hidden: active ? undefined : '', tabindex: active && disabled !== true ? 0 : -1 };
}

/** Grid or tree-grid root attributes the connection projects, for server rendering and hydration. */
export function getTabularGridRootAttributes(context: TabularGridAttributeContext): TabularGridAttributes {
  return Object.freeze(gridRootAttributes(context.snapshot.tabular, context.projection, context.profile === 'data-tree-grid'));
}

/** Column header attributes the connection projects, for server rendering and hydration. */
export function getTabularGridColumnHeaderAttributes(context: TabularGridAttributeContext, reference: GridDOMColumnHeaderAttributeOptions): TabularGridAttributes {
  const snapshot = context.snapshot.tabular;
  return Object.freeze(gridColumnHeaderAttributes(snapshot, resolveHeaderReference(snapshot, reference), reference.idPrefix));
}

/** Row attributes the connection projects, for server rendering and hydration. */
export function getTabularGridRowAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMRowOptions, 'rowID' | 'disabled'>): TabularGridAttributes {
  const tree = context.profile === 'data-tree-grid';
  const lookup = projectedGridRows(context.projection.rows, tree).get(options.rowID);
  return Object.freeze(gridRowAttributes(context.projection, lookup, tree, options.disabled));
}

/** Cell attributes, including the current-cell Tab stop, for server rendering and hydration. */
export function getTabularGridCellAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMCellOptions, 'cell' | 'disabled'>): TabularGridAttributes {
  const projection = context.projection;
  const lookup = projectedGridRows(projection.rows, context.profile === 'data-tree-grid').get(options.cell.rowID);
  const columnIndex = projectedGridColumns(projection, context.snapshot.tabular).get(options.cell.columnID);
  return Object.freeze(gridCellAttributes(projection, options.cell, lookup, columnIndex, options.disabled));
}

/** Sort trigger attributes the connection projects, for server rendering and hydration. */
export function getTabularGridSortTriggerAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMSortTriggerOptions, 'columnID'>): TabularGridAttributes {
  return Object.freeze(sortTriggerAttributes(context.snapshot.tabular, options.columnID));
}

/** Tree-grid row disclosure attributes the connection projects, for server rendering and hydration. */
export function getTabularGridRowDisclosureAttributes(context: TabularGridAttributeContext, options: GridDOMDisclosureOptions): TabularGridAttributes {
  return Object.freeze(gridRowDisclosureAttributes(context.projection, options.rowID, options.disabled));
}

/** Editor visibility and Tab stop the connection projects, for server rendering and hydration. */
export function getTabularGridEditorAttributes(context: TabularGridAttributeContext, options: Pick<GridDOMEditorOptions, 'cell' | 'disabled'>): TabularGridAttributes {
  return Object.freeze(gridEditorAttributes(context.snapshot.edit, options.cell, options.disabled));
}
