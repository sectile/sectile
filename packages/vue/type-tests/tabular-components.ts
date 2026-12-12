import { shallowRef } from 'vue'
import { getAllMatchingSelectionState } from '@sectile/tabular/data-table'
import type { TabularBulkSelectionState } from '@sectile/tabular'
import { projectTabularHeaders, type TabularHeaderLayout } from '@sectile/tabular/model'
const headerLayout: readonly TabularHeaderLayout[] = projectTabularHeaders({ columns: [{ id: 'name' }], headers: [] }, new Map([['name', 1]]))
// @ts-expect-error accepted header layout is readonly
headerLayout[0]!.colSpan = 2
import {
  useDataTable,
  createDataTableComponents,
  type DataTableBodyProps,
  type DataTableBodySlotProps,
  type DataTableBulkSelectionControlProps,
  type DataTableCellProps,
  type DataTableColumnHeaderProps,
  type DataTableColumnState,
  type DataTableController,
  type DataTableHeaderRowProps,
  type DataTableQuery,
  type DataTableRootProps,
  type DataTableSelectionControlProps,
  type UseDataTableOptions,
} from '@sectile/vue/data-table'
import {
  useDataGrid,
  createDataGridComponents,
  type DataGridBodyProps,
  type DataGridBodySlotProps,
  type DataGridCellProps,
  type DataGridRootExpose,
  type DataGridRowProps,
  type UseDataGridOptions,
} from '@sectile/vue/data-grid'
import {
  useDataTreeGrid,
  createDataTreeGridComponents,
  type DataTreeGridBodySlotProps,
  type DataTreeGridCellProps,
  type DataTreeGridRootExpose,
  type DataTreeGridRowDisclosureProps,
  type DataTreeGridSourceResolver,
} from '@sectile/vue/data-tree-grid'

interface UserCells { readonly name: string; readonly active: boolean; readonly profile: { readonly name: string }; readonly items: readonly { readonly price: number }[] }
interface UserGroupCells { readonly label: string; readonly memberCount: number }

const query = shallowRef<DataTableQuery>({ sort: [], filters: [], groups: [], aggregates: [], pivots: [] })
const columnState = shallowRef<DataTableColumnState>({ order: ['name'], hidden: [], pinnedStart: [], pinnedEnd: [] })
const inferredTable = useDataTable({
  query,
  columnState,
  source: async (request) => ({
    ...request,
    viewRevision: 1,
    matchingLeafCount: { kind: 'known', value: 1 },
    visibleRowCount: { kind: 'known', value: 1 },
    rows: [{ kind: 'leaf', id: 'u1', cells: { name: 'Ada', active: true, profile: { name: 'Ada' }, items: [{ price: 10 }] } }],
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'active' }, { id: 'profile.name' }, { id: 'items[0].price' }], headers: [] },
    removedRowIDs: [],
  }),
})
const table = inferredTable
const bulkState: TabularBulkSelectionState = getAllMatchingSelectionState(table.getSnapshot())
const validBulkStates: readonly TabularBulkSelectionState[] = ['unchecked', 'indeterminate', 'checked']
// @ts-expect-error portable state uses the indeterminate value, not an ARIA token
const invalidBulkState: TabularBulkSelectionState = 'mixed'
// @ts-expect-error an aggregate result is not guaranteed to be fully checked
const uncheckedNarrowing: 'checked' = getAllMatchingSelectionState(table.getSnapshot())
// @ts-expect-error the getter consumes a profile snapshot, not a raw selection
getAllMatchingSelectionState({ kind: 'explicit-rows', rowIDs: [] })
void bulkState; void validBulkStates; void invalidBulkState; void uncheckedNarrowing
const groupedTable = useDataTable({ source: async (request) => ({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 2 }, rows: [{ kind: 'leaf', id: 'u1', cells: { name: 'Ada', active: true, profile: { name: 'Ada' }, items: [{ price: 10 }] } }, { kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded: true, cells: { label: 'People', memberCount: 1 } }], columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'label' }], headers: [] }, removedRowIDs: [] }) })
const grid = useDataGrid({ source: async (request) => ({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows: [{ kind: 'leaf', id: 'u1', cells: { name: 'Ada', active: true, profile: { name: 'Ada' }, items: [{ price: 10 }] } }], columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name', capabilities: ['edit'] }, { id: 'active' }], headers: [] }, removedRowIDs: [] }) })
const tree = useDataTreeGrid({ source: async (request) => ({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows: [{ kind: 'leaf', id: 'u1', cells: { name: 'Ada', active: true, profile: { name: 'Ada' }, items: [{ price: 10 }] } }], columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name', capabilities: ['edit'] }, { id: 'active' }], headers: [] }, removedRowIDs: [] }), defaultExpansion: [] })
const Table = createDataTableComponents(table)
const Grid = createDataGridComponents(grid)
const acceptedGridSizes: Readonly<Record<string, number>> = grid.columnSizes.value
// @ts-expect-error accepted size publication is readonly
grid.columnSizes.value = {}
// @ts-expect-error accepted size entries are readonly
grid.columnSizes.value.name = 100
void acceptedGridSizes
const TreeGrid = createDataTreeGridComponents(tree)
const remoteGroup: InstanceType<typeof TreeGrid.BulkSelectionControl>['$props'] = {
  target: { kind: 'group-leaves', groupID: 'g' },
  groupSelection: { totalLeafCount: 2, selectedLeafCount: 1, scope: {
    groupID: 'g', sourceGeneration: 0, matchRevision: 0, rowSelectionRevision: 0, membershipRevision: 1,
  } },
}
void remoteGroup
const acceptedTableSizes: Readonly<Record<string, number>> = table.columnSizes.value
const acceptedTreeSizes: Readonly<Record<string, number>> = tree.columnSizes.value
// @ts-expect-error accepted size publication is readonly
table.columnSizes.value = {}
// @ts-expect-error accepted size publication is readonly
tree.columnSizes.value = {}
void acceptedTableSizes; void acceptedTreeSizes
type TableProviderProps = InstanceType<typeof Table.Provider>['$props']
const tableProviderHasController: 'controller' extends keyof TableProviderProps ? true : false = false

type InferredCells = typeof inferredTable extends DataTableController<infer Cells> ? Cells : never
const inferredName: InferredCells['name'] = 'Ada'
const rootProps: DataTableRootProps = { onCommand: () => {} }
const expose: DataGridRootExpose<UserCells> = { controller: grid, refresh() {}, focusCurrent() {}, requestRevealCell: () => true }
const treeExpose: DataTreeGridRootExpose<UserCells> = { controller: tree, refresh() {}, focusCurrent() {}, requestRevealCell: () => true, requestRevealRow: () => false }
const selectionAnnouncer: DataTableRootProps = { announceSelection: ({ change, count }) => `${change} ${count.kind}` }
const disabledRow: DataGridRowProps = { rowID: 'r1', disabled: true }
const disabledTableCell: DataTableCellProps<keyof UserCells> = { column: 'name', disabled: true }
const visibleRowsControl: DataTableBulkSelectionControlProps = { target: { kind: 'visible-rows' } }
// @ts-expect-error a bulk target names one of the three kinds
const unknownBulkTarget: DataTableBulkSelectionControlProps = { target: { kind: 'selected-rows' } }
const selectionOptions: Pick<UseDataGridOptions, 'selectionMode' | 'isRowSelectable'> = { selectionMode: 'single', isRowSelectable: (rowID) => rowID !== 'r2' }
// @ts-expect-error the selection mode is none, single or multiple
const unknownSelectionMode: Pick<UseDataTableOptions, 'selectionMode'> = { selectionMode: 'several' }
void treeExpose; void selectionAnnouncer; void disabledRow; void disabledTableCell; void visibleRowsControl; void unknownBulkTarget; void selectionOptions; void unknownSelectionMode
const resolver: DataTreeGridSourceResolver<UserCells> = async (request) => ({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 }, rows: [], columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'active' }], headers: [] }, removedRowIDs: [] })
const flatHeader: DataTableHeaderRowProps = {}
const automaticTableBody: DataTableBodyProps = { rowAttributes: { class: 'shipment-row' } }
const manualGridBody: DataGridBodyProps = { manual: true, rowAttributes: { 'data-density': 'compact' } }
const inheritedTableCell: DataTableCellProps<keyof UserCells> = { column: 'name' }
const leafColumnHeader: DataTableColumnHeaderProps<keyof UserCells> = { column: 'name' }
const groupedColumnHeader: DataTableColumnHeaderProps<keyof UserCells> = { header: 'employment' }
const reorderableColumnHeader: DataTableColumnHeaderProps<keyof UserCells> = { column: 'name', reorderable: true }
const columnMoveAnnouncer: DataTableRootProps = { announceColumnMove: ({ label, position, count }) => `${label}, ${position} / ${count}` }
const resizeHandleProps: InstanceType<typeof Table.ColumnResizeHandle>['$props'] = { column: 'name', step: 12, autoSize: true }
const explicitGridCell: DataGridCellProps<keyof UserCells> = { rowID: 'r1', column: 'name' }
const inheritedTreeCell: DataTreeGridCellProps<keyof UserCells> = { column: 'name' }
const nestedObjectCell: InstanceType<typeof Table.Cell>['$props'] = { column: 'profile.name' }
const nestedArrayCell: InstanceType<typeof Table.Cell>['$props'] = { column: 'items[0].price' }
const inheritedSelection: DataTableSelectionControlProps = {}
// @ts-expect-error row selection is not form data
const namedSelection: DataTableSelectionControlProps = { name: 'users' }
const inheritedDisclosure: DataTreeGridRowDisclosureProps = {}
// A detail is opened per leaf row ID, controlled or started, and its parts inherit that ID inside an automatic row.
const detailTable = useDataTable({ source: resolver, defaultDetailExpansion: ['u1'], onDetailExpansionChange: (rowIDs: readonly string[]) => void rowIDs })
const detailControlled = useDataGrid({ source: resolver, detailExpansion: shallowRef<readonly string[]>([]) })
const detailDisclosure: InstanceType<typeof Table.DetailDisclosure>['$props'] = {}
const detailCell: InstanceType<typeof Table.DetailCell>['$props'] = { rowID: 'u1' }
// @ts-expect-error The detail row is a leaf row's own, so it takes no column.
const detailColumn: InstanceType<typeof Table.DetailRow>['$props'] = { column: 'name' }
type IsAny<Value> = 0 extends (1 & Value) ? true : false
type TableBodyRow = DataTableBodySlotProps<UserCells>['row']
type GridBodyRow = DataGridBodySlotProps<UserCells>['row']
type TreeBodyRow = DataTreeGridBodySlotProps<UserCells>['row']
type GroupedTableRow = DataTableBodySlotProps<UserCells, UserGroupCells>['row']
const tableBodyRowIsTyped: IsAny<TableBodyRow> = false
const gridBodyRowIsTyped: IsAny<GridBodyRow> = false
const treeBodyRowIsTyped: IsAny<TreeBodyRow> = false
const bodyName: string = {} as TableBodyRow['cells']['name']
const groupedValue = (row: GroupedTableRow): string | number => row.kind === 'leaf' ? row.cells.name : row.cells.memberCount
// @ts-expect-error Bound component paths are inferred from source row cells.
const invalidNestedCell: InstanceType<typeof Table.Cell>['$props'] = { column: 'items.price' }
// @ts-expect-error Bound component columns are limited to the view cell schema.
const invalidCell: DataTableCellProps<keyof UserCells> = { column: 'missing' }
// @ts-expect-error Leaf headers are limited to the view cell schema.
const invalidColumnHeader: DataTableColumnHeaderProps<keyof UserCells> = { column: 'missing' }
// @ts-expect-error A header binds either a leaf column or a schema header node, never both.
const ambiguousColumnHeader: DataTableColumnHeaderProps<keyof UserCells> = { column: 'name', header: 'employment' }
// @ts-expect-error A header group is not a column, so it cannot be reordered.
const reorderableGroupHeader: DataTableColumnHeaderProps<keyof UserCells> = { header: 'employment', reorderable: true }
// @ts-expect-error Resize bounds belong to the column definition, not the handle.
const handleBounds: InstanceType<typeof Table.ColumnResizeHandle>['$props'] = { column: 'name', minSize: 50 }
// @ts-expect-error Header depth is derived from the header schema, not a component prop.
const legacyHeaderDepth: DataTableHeaderRowProps = { depth: 0 }
// Editing: the source writes commits, and the editor names its blur and commit policies.
const committingGrid = useDataGrid({ source: resolver, commitValue: async (request, { signal }) => { void [request.requestID, request.changes, signal] }, commitTimeoutMs: 5000, onCommitError: (error: unknown) => void error })
const editorProps: InstanceType<typeof Grid.Editor>['$props'] = { column: 'name', blur: 'keep', commitOn: 'change' }
const editorError: InstanceType<typeof Grid.EditorError>['$props'] = { column: 'name' }
// @ts-expect-error The blur policy is one of commit, cancel and keep.
const invalidBlur: InstanceType<typeof Grid.Editor>['$props'] = { column: 'name', blur: 'ignore' }
// @ts-expect-error Cancelling on blur is the `blur: 'cancel'` policy now.
const legacyCancelOnBlur: InstanceType<typeof Grid.Editor>['$props'] = { column: 'name', cancelOnBlur: true }
// @ts-expect-error A table has no edit session, so it has no editor error part.
const tableEditorError = Table.EditorError
void [committingGrid, editorProps, editorError, invalidBlur, legacyCancelOnBlur, tableEditorError]
// Every profile takes the sort rule limit that bounds how many rules a gesture appends.
const limitedTable = useDataTable({ source: resolver, sortRuleLimit: 2 })
const limitedGrid = useDataGrid({ source: resolver, sortRuleLimit: 2 })
const limitedTree = useDataTreeGrid({ source: resolver, sortRuleLimit: 2 })
// @ts-expect-error The sort rule limit is a number.
const invalidSortRuleLimit = useDataTable({ source: resolver, sortRuleLimit: '2' })
void [limitedTable, limitedGrid, limitedTree, invalidSortRuleLimit]
void [Table, Grid, TreeGrid, groupedTable, tableProviderHasController, inferredName, rootProps, expose, resolver, flatHeader, automaticTableBody, manualGridBody, inheritedTableCell, leafColumnHeader, groupedColumnHeader, reorderableColumnHeader, columnMoveAnnouncer, resizeHandleProps, reorderableGroupHeader, handleBounds, explicitGridCell, inheritedTreeCell, nestedObjectCell, nestedArrayCell, invalidNestedCell, inheritedSelection, namedSelection, inheritedDisclosure, detailTable, detailControlled, detailDisclosure, detailCell, detailColumn, tableBodyRowIsTyped, gridBodyRowIsTyped, treeBodyRowIsTyped, bodyName, groupedValue, invalidCell, invalidColumnHeader, ambiguousColumnHeader, legacyHeaderDepth]
