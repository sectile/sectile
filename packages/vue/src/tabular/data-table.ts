import type { DataTableColumnID, DataTableGroupCellsFromSource, DataTableLeafCellsFromSource, DataTableReactiveInput, DataTableWritableRef, DataTableSourceResponse } from './schema.js'
export type { DataTableFieldPath, DataTableColumnID, DataTableCellValue, DataTableReactiveInput, DataTableWritableRef, DataTableLeafCellsFromSource, DataTableGroupCellsFromSource } from './schema.js'
import {
  getCurrentScope,
  onScopeDispose,
  toValue,
  watch,
  type Component,
  type ComputedRef,
  type InjectionKey,
  type ShallowRef,
} from 'vue'
import {
  connectDataTable,
  type DataTableColumnSizeState as DOMDataTableColumnSizeState,
  type DataTableDOMCommand as DOMDataTableCommand,
  type DataTableConnection,
  type TabularDOMColumnMoveAnnouncement,
  type TabularDOMLoadAnnouncement,
  type TabularDOMCommitFailureAnnouncement,
  type TabularDOMSelectionAnnouncement,
} from '@sectile/dom/tabular'
import {
  createDataTable,
  type DataTableCommand as SemanticDataTableCommand,
  type DataTableController as SemanticDataTableController,
  type DataTableEvent,
  type DataTableOptions as SemanticDataTableOptions,
  type DataTableProjection,
  type DataTableUpdate,
} from '@sectile/tabular/data-table'
import type {
  TabularAcceptedViewState,
  TabularAccessState,
  TabularCellRecord,
  TabularColumnState,
  TabularError,
  TabularGroupID,
  TabularHeaderNodeID,
  TabularLimits,
  TabularSpanPolicies,
  TabularLoadStatus,
  TabularQuery,
  TabularQueryChangeDetails,
  TabularRequest,
  TabularRequestState,
  TabularResult,
  TabularRow,
  TabularRowID,
  TabularRowSelection,
  TabularSelectionMode,
  TabularSnapshot,
  TabularView,
  TabularViewResponse,
  TabularWireValue,
} from '@sectile/tabular'
import type { PrimitiveAs } from '../primitive.js'
import { createTabularHost, createTabularParts, dataTablePartAttributes, type HostConnection, type TabularCellSlotState, type TabularFilterControlConversion, type TabularGroupSlotState, type TabularHost } from './tabular.parts.js'
import {
  createTabularComponentSuite,
  type TabularAutomaticBodyProps, type TabularBodyComponent,
  type TabularComponent,
} from './tabular.components.js'
import { controlledValues, aliasVueProfileController, createVueProfileController, exportProfileRows, semanticController, subscribeCellReload, type TabularCellReloadDetails, type VueProfileController, watchPageOwner } from './tabular.controller.js'
import type { TabularExportAdapter, TabularExportOptions } from '@sectile/tabular/interchange'
import { useProfile, type ProfileContext } from './tabular.context.js'
import { startingColumnSchema, useProfileSource, type SourceResolver, type SourceReturn } from './source.js'
import type { TabularValueCommitHandler } from '@sectile/dom/tabular'
import type { TabularEditorSlotState } from './tabular.parts.js'
export type { TabularEditorSlotState as DataTableEditorSlotState } from './tabular.parts.js'


export type DataTableQuery = TabularQuery
export type DataTableViewRow<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularRow<LeafCells, GroupCells>
export type DataTableView<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularView<DataTableViewRow<LeafCells, GroupCells>>
export type DataTableViewResponse<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularViewResponse<DataTableViewRow<LeafCells, GroupCells>>
export type DataTableRowSelection = TabularRowSelection
export type DataTableGroupID = TabularGroupID
export type DataTableRowID = TabularRowID
export type DataTableColumnState = TabularColumnState
export type DataTableAccessState = TabularAccessState
export type DataTableRequestState = TabularRequestState
export type DataTableAcceptedViewState<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularAcceptedViewState<DataTableViewRow<LeafCells, GroupCells>>
export type DataTableColumnSizeState = DOMDataTableColumnSizeState
export type DataTableLoadStatus = TabularLoadStatus
/** The words for one settled load, or null to stay silent; the root keeps a polite live region only when given one. */
export type DataTableLoadAnnouncer = (announcement: TabularDOMLoadAnnouncement) => string | null

export type DataTableColumnMoveAnnouncer = (announcement: TabularDOMColumnMoveAnnouncement) => string | null
/** The words for a range, page, all-matching or clear selection gesture, or null to stay silent. */
export type DataTableSelectionAnnouncer = (announcement: TabularDOMSelectionAnnouncement) => string | null
export type DataTableCommitFailureAnnouncer = (announcement: TabularDOMCommitFailureAnnouncement) => string | null
export type DataTableSemanticCommand = SemanticDataTableCommand
export type DataTableCommand = DOMDataTableCommand
export type DataTableError = TabularError
export type DataTableCommandHandler = (command: DataTableCommand) => void
export type DataTableErrorHandler = (error: DataTableError) => void
export type DataTableSourceErrorHandler = (error: unknown) => void
export type DataTableStatusChangeHandler = (status: DataTableLoadStatus) => void
export { useColumnFilter, type ColumnFilterController, type ColumnFilterOptions } from './tabular.controller.js'
export type DataTableCellReloadDetails = TabularCellReloadDetails
export type DataTableCellReloadHandler = (details: DataTableCellReloadDetails) => void
export type { TabularCellSlotState as DataTableCellSlotState, TabularGroupSlotState as DataTableGroupSlotState } from './tabular.parts.js'
export type DataTableQueryChangeDetails = TabularQueryChangeDetails
export type DataTableQueryChangeHandler = (query: DataTableQuery, details: DataTableQueryChangeDetails) => void
export type DataTableRowSelectionChangeHandler = (selection: DataTableRowSelection) => void
export type DataTableColumnStateChangeHandler = (state: DataTableColumnState) => void
export type DataTableAccessStateChangeHandler = (state: DataTableAccessState) => void
export type DataTableExpansionChangeHandler = (expansion: readonly DataTableGroupID[]) => void
export type DataTableDetailExpansionChangeHandler = (detailExpansion: readonly DataTableRowID[]) => void
export type DataTableColumnSizeChangeHandler = (state: DataTableColumnSizeState) => void

export type DataTableSourceResolver<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = (request: TabularRequest, context: { readonly signal: AbortSignal }) => DataTableViewResponse<LeafCells, GroupCells> | Promise<DataTableViewResponse<LeafCells, GroupCells>>

export interface UseDataTableOptions<Source extends SourceResolver = DataTableSourceResolver> {
  readonly source: Source
  readonly sourceKey?: DataTableReactiveInput<string>
  readonly limits?: Partial<TabularLimits>
  /** The functions the columns' span fields name: equality for `rowSpan` and column spans for `colSpan`. */
  readonly spanPolicies?: TabularSpanPolicies
  /** How many rows can be selected: `multiple` (default), `single`, which replaces the selection and rejects every bulk gesture, or `none`. */
  readonly selectionMode?: TabularSelectionMode
  /** Rows for which this is false cannot be toggled, and ranges and the page leave them out. An all-matching selection holds them: whoever carries it out leaves them out. */
  readonly isRowSelectable?: (rowID: TabularRowID) => boolean
  /** Rows per aligned block a window access loads and retains; defaults to 100. */
  readonly windowBlockSize?: number
  /** How many sort rules a gesture may append before the lowest-priority rule gives way; defaults to `limits.maxSortRules`. */
  readonly sortRuleLimit?: number
  readonly initialView?: DataTableSourceResponse<Source>
  /** Milliseconds a request may stay pending before it fails with a retryable `TimeoutError`; unset, never. */
  readonly timeoutMs?: number
  readonly onSourceError?: DataTableSourceErrorHandler
  readonly onSourceStatusChange?: DataTableStatusChangeHandler
  /** Writes the edits a person commits; returning saves them, rejecting fails the request, and a rejection carrying `cells` fails only those. */
  readonly commitValue?: TabularValueCommitHandler
  /** Milliseconds a commit may stay pending before it fails with a `TimeoutError`; unset, never. */
  readonly commitTimeoutMs?: number
  /** Called once for each failed commit, with the handler's rejection or the timeout. */
  readonly onCommitError?: (error: unknown) => void
  /** Called when a cell asks to be loaded again, with the cell and the source generation it was shown under. */
  readonly onCellReload?: DataTableCellReloadHandler
  readonly query?: DataTableWritableRef<DataTableQuery>
  readonly defaultQuery?: DataTableQuery
  readonly onQueryChange?: DataTableQueryChangeHandler
  readonly rowSelection?: DataTableWritableRef<DataTableRowSelection>
  readonly defaultRowSelection?: DataTableRowSelection
  readonly onRowSelectionChange?: DataTableRowSelectionChangeHandler
  readonly columnState?: DataTableWritableRef<DataTableColumnState>
  readonly defaultColumnState?: DataTableColumnState
  readonly onColumnStateChange?: DataTableColumnStateChangeHandler
  readonly accessState?: DataTableWritableRef<DataTableAccessState>
  readonly defaultAccessState?: DataTableAccessState
  readonly onAccessStateChange?: DataTableAccessStateChangeHandler
  readonly expansion?: DataTableWritableRef<readonly DataTableGroupID[]>
  readonly defaultExpansion?: readonly DataTableGroupID[]
  readonly onExpansionChange?: DataTableExpansionChangeHandler
  /** The leaf rows whose detail row is open. Controlled with `detailExpansion`, or started with `defaultDetailExpansion`. */
  readonly detailExpansion?: DataTableWritableRef<readonly DataTableRowID[]>
  readonly defaultDetailExpansion?: readonly DataTableRowID[]
  readonly onDetailExpansionChange?: DataTableDetailExpansionChangeHandler
  readonly columnSizeState?: DataTableWritableRef<Readonly<Record<string, number>>>
  readonly defaultColumnSizeState?: Readonly<Record<string, number>>
  readonly onColumnSizeStateChange?: DataTableColumnSizeChangeHandler
}

declare const dataTableSchema: unique symbol
export interface DataTableController<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> extends VueProfileController<TabularSnapshot, DataTableEvent, SemanticDataTableCommand>, SourceReturn<DataTableSourceResolver<LeafCells, GroupCells>> {
  readonly [dataTableSchema]?: { readonly leaf: LeafCells; readonly group: GroupCells }
  readonly acceptedViewState: ComputedRef<DataTableAcceptedViewState<LeafCells, GroupCells>>
  readonly columnSizes: Readonly<ShallowRef<Readonly<Record<string, number>>>>
  getProjection(): DataTableProjection
}

const hosts = new WeakMap<object, TabularHost>()

export function useDataTable<
  const Source extends SourceResolver,
  LeafCells extends object = DataTableLeafCellsFromSource<Source>,
  GroupCells extends object = DataTableGroupCellsFromSource<Source>,
>(options: UseDataTableOptions<Source>): DataTableController<LeafCells, GroupCells> {
  assertExclusive(options, 'query')
  assertExclusive(options, 'rowSelection')
  assertExclusive(options, 'columnState')
  assertExclusive(options, 'accessState')
  assertExclusive(options, 'expansion')
  assertExclusive(options, 'detailExpansion')
  assertExclusive(options, 'columnSizeState')
  const initialValues = Object.freeze({
    ...(options.query === undefined && options.defaultQuery === undefined ? {} : { query: options.query?.value ?? options.defaultQuery }),
    ...(options.rowSelection === undefined && options.defaultRowSelection === undefined ? {} : { rowSelection: options.rowSelection?.value ?? options.defaultRowSelection }),
    ...(options.columnState === undefined && options.defaultColumnState === undefined ? {} : { columnState: options.columnState?.value ?? options.defaultColumnState }),
    ...(options.accessState === undefined && options.defaultAccessState === undefined ? {} : { accessState: options.accessState?.value ?? options.defaultAccessState }),
    ...(options.expansion === undefined && options.defaultExpansion === undefined ? {} : { expansion: options.expansion?.value ?? options.defaultExpansion }),
    ...(options.detailExpansion === undefined && options.defaultDetailExpansion === undefined ? {} : { detailExpansion: options.detailExpansion?.value ?? options.defaultDetailExpansion }),
  })
  const semanticOptions: SemanticDataTableOptions = {
    ...startingColumnSchema(options),
    ...(options.limits === undefined ? {} : { limits: options.limits }),
    ...(options.spanPolicies === undefined ? {} : { spanPolicies: options.spanPolicies }),
    ...(options.selectionMode === undefined ? {} : { selectionMode: options.selectionMode }),
    ...(options.isRowSelectable === undefined ? {} : { isRowSelectable: options.isRowSelectable }),
    ...(options.windowBlockSize === undefined ? {} : { windowBlockSize: options.windowBlockSize }),
    ...(options.sortRuleLimit === undefined ? {} : { sortRuleLimit: options.sortRuleLimit }),
    controlled: {
      query: options.query !== undefined,
      rowSelection: options.rowSelection !== undefined,
      columnState: options.columnState !== undefined,
      accessState: options.accessState !== undefined,
      expansion: options.expansion !== undefined,
      detailExpansion: options.detailExpansion !== undefined,
    },
    initialValues,
    ...(options.onQueryChange === undefined ? {} : { onQueryChange: options.onQueryChange }),
    ...(options.onRowSelectionChange === undefined ? {} : { onRowSelectionChange: options.onRowSelectionChange }),
    ...(options.onColumnStateChange === undefined ? {} : { onColumnStateChange: options.onColumnStateChange }),
    ...(options.onAccessStateChange === undefined ? {} : { onAccessStateChange: options.onAccessStateChange }),
    ...(options.onExpansionChange === undefined ? {} : { onExpansionChange: options.onExpansionChange }),
    ...(options.onDetailExpansionChange === undefined ? {} : { onDetailExpansionChange: options.onDetailExpansionChange }),
  }
  const semantic = createDataTable(semanticOptions)
  const base = createVueProfileController(semantic)
  const host = createTabularHost(Object.freeze({
    ...(options.columnSizeState === undefined ? {} : { columnSizes: options.columnSizeState.value }),
    ...(options.defaultColumnSizeState === undefined ? {} : { defaultColumnSizes: options.defaultColumnSizeState }),
    ...(options.onColumnSizeStateChange === undefined ? {} : { onColumnSizesChange: options.onColumnSizeStateChange }),
  }))
  const controller = Object.freeze({ ...base, columnSizes: host.columnSizes, getProjection: () => semantic.getProjection() })
  aliasVueProfileController(controller, base)
  hosts.set(controller, host)
  if (options.initialView !== undefined) unwrapResult(controller.synchronizeView(options.initialView))
  const source = useProfileSource(controller, options.source, {
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
    ...(options.onSourceError === undefined ? {} : { onError: options.onSourceError }),
    ...(options.onSourceStatusChange === undefined ? {} : { onStatusChange: options.onSourceStatusChange }),
    ...(options.commitValue === undefined ? {} : { commitValue: options.commitValue }),
    ...(options.commitTimeoutMs === undefined ? {} : { commitTimeoutMs: options.commitTimeoutMs }),
    ...(options.onCommitError === undefined ? {} : { onCommitError: options.onCommitError }),
  })
  const stops: Array<() => void> = []
  if (options.onCellReload !== undefined) stops.push(subscribeCellReload(controller, options.onCellReload))
  const sync = (): void => { unwrapResult(controller.syncControlledValues(controlledValues(options))) }
  for (const source of [options.query, options.rowSelection, options.columnState, options.accessState, options.expansion, options.detailExpansion]) if (source !== undefined) stops.push(watch(() => source.value, sync, { deep: false }))
  if (options.accessState !== undefined) stops.push(watchPageOwner(controller, sync))
  if (options.sourceKey !== undefined) stops.push(watch(() => toValue(options.sourceKey!), () => { unwrapResult(controller.dispatch({ type: 'replace-source' })) }))
  const dispose = controller.dispose
  const wrapped = Object.freeze({
    ...controller,
    status: source.status,
    error: source.error,
    pagination: source.pagination,
    reload: source.reload,
    cancel: source.cancel,
    replaceResolver: (resolver: DataTableSourceResolver<LeafCells, GroupCells>) => source.replaceResolver(resolver as SourceResolver),
    dispose: () => { for (const stop of stops.splice(0)) stop(); source.dispose(); dispose() },
  }) as DataTableController<LeafCells, GroupCells>
  aliasVueProfileController(wrapped, controller)
  hosts.set(wrapped, host)
  if (options.columnSizeState !== undefined) stops.push(watch(() => options.columnSizeState!.value, (value) => {
    host.synchronizeColumnSizes(value, controlledValues(options))
  }, { deep: false }))
  if (getCurrentScope() !== undefined) onScopeDispose(wrapped.dispose)
  return wrapped
}

export interface DataTableContextValue extends Omit<ProfileContext<TabularSnapshot, DataTableEvent, SemanticDataTableCommand, HostConnection>, 'connection' | 'idPrefix'> {}
const publicKey: InjectionKey<ProfileContext<TabularSnapshot, DataTableEvent, SemanticDataTableCommand, HostConnection>> = Symbol('SectileDataTable')
const privateKey: InjectionKey<ProfileContext<TabularSnapshot, DataTableEvent, SemanticDataTableCommand, HostConnection>> = Symbol('SectileDataTableHost')
export function useDataTableContext(): DataTableContextValue { return useProfile(publicKey, 'useDataTableContext') }

const parts = createTabularParts({
  profile: 'data-table', prefix: 'DataTable', publicKey, privateKey, attributes: dataTablePartAttributes(),
  connect: (element, controller, callbacks) => connectDataTable({
    controller: semanticController(controller) as SemanticDataTableController,
    table: element as HTMLTableElement,
    idPrefix: callbacks.idPrefix,
    ...hosts.get(controller)?.getOptions(),
    ...(callbacks.onCommand === undefined ? {} : { onCommand: callbacks.onCommand as DataTableCommandHandler }),
    ...(callbacks.liveRegion === undefined ? {} : { liveRegion: callbacks.liveRegion }),
    onSnapshotChange: callbacks.onSnapshotChange,
  }) as HostConnection,
  connectionChanged: (controller, connection) => hosts.get(controller)?.connectionChanged(connection),
  startingColumnSizes: (controller) => hosts.get(controller)?.startingColumnSizes(),
})

export type DataTableExportOptions = Omit<TabularExportOptions, 'resolve'>

/**
 * Writes the table's rows to an export adapter a chunk at a time (`exportTabular`). The table's own source answers the
 * windows and the selected rows the export asks for, so `resolve` is not an option here.
 */
export function exportDataTable<Out, LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells>(controller: DataTableController<LeafCells, GroupCells>, adapter: TabularExportAdapter<Out>, options?: DataTableExportOptions): Promise<TabularResult<Out>> {
  return exportProfileRows(controller as unknown as VueProfileController<TabularSnapshot, DataTableEvent, SemanticDataTableCommand>, adapter, options)
}

export interface DataTableProviderProps {}
export interface DataTableRootProps { readonly onCommand?: DataTableCommandHandler; readonly onError?: DataTableErrorHandler; /** Words for each settled load; given, the root keeps a polite live region and writes them there, and null stays silent. */ readonly announce?: DataTableLoadAnnouncer; /** Words for each column move, such as "Name, column 2 of 5"; given, the root keeps the same polite live region, and null stays silent. */ readonly announceColumnMove?: DataTableColumnMoveAnnouncer; /** Words for a range, page, all-matching or clear selection gesture; given, the root keeps the same polite live region, and null stays silent. */ readonly announceSelection?: DataTableSelectionAnnouncer; /** Words for edits the source refused; given, the root keeps the same polite live region, and null stays silent. */ readonly announceCommitFailure?: DataTableCommitFailureAnnouncer; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface DataTableRootSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> { readonly acceptedViewState: DataTableAcceptedViewState<LeafCells, GroupCells>; readonly requestState: DataTableRequestState; readonly query: DataTableQuery; readonly rowSelection: DataTableRowSelection; readonly columnState: DataTableColumnState; /** The visible columns in display order: start pins, then the rest, then end pins. */ readonly columns: readonly DataTableColumnID<LeafCells, GroupCells>[]; readonly accessState: DataTableAccessState; readonly expansion: readonly DataTableGroupID[]; /** The leaf rows whose detail row is open. */ readonly detailExpansion: readonly DataTableRowID[]; readonly rows: readonly DataTableViewRow<LeafCells, GroupCells>[] }
export interface DataTableRootExpose<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> { readonly controller: DataTableController<LeafCells, GroupCells>; refresh(): void }
export interface DataTablePartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export type DataTableHeaderRowProps = DataTablePartProps
export type DataTableColumnHeaderProps<Column extends string = string> = DataTablePartProps & (
  /** `reorderable` lets a person drag the header, or move it with Alt and the arrow, Home and End keys. */
  | { readonly column: Column; readonly header?: never; readonly reorderable?: boolean }
  | { readonly header: TabularHeaderNodeID; readonly column?: never; readonly reorderable?: never }
)
export interface DataTableSortTriggerProps<Column extends string = string> extends DataTablePartProps { readonly column: Column }
export type DataTableFilterControlProps<Column extends string = string> = DataTablePartProps & TabularFilterControlConversion & ({ readonly scope: 'global'; readonly id: string; readonly predicate: string } | { readonly scope: 'column'; readonly column: Column; readonly id: string; readonly predicate: string })
export interface DataTableColumnResizeHandleProps<Column extends string = string> extends DataTablePartProps { readonly column: Column; /** Pixels one arrow key changes the column by; Shift changes it by four steps. */ readonly step?: number; /** Whether Enter or a double click fits the column to its content; defaults to the column's `autoSize`. */ readonly autoSize?: boolean }
/** `disabled` projects `aria-disabled`; leaving a row out of ranges and bulk selection comes only from `isRowSelectable`. */
export interface DataTableRowProps extends DataTablePartProps { readonly rowID: DataTableRowID | DataTableGroupID; readonly disabled?: boolean }
export interface DataTableSelectionControlProps extends DataTablePartProps { readonly rowID?: DataTableRowID; readonly disabled?: boolean }
export interface DataTableBulkSelectionControlProps extends DataTablePartProps { /** `visible-rows` is the current page, or the loaded blocks of a window. */ readonly target: { readonly kind: 'all-matching' } | { readonly kind: 'visible-rows' } | { readonly kind: 'group-leaves'; readonly groupID: DataTableGroupID }; readonly disabled?: boolean; readonly groupSelection?: import('@sectile/tabular/data-table').TabularGroupSelectionAggregate | null }
export interface DataTableDisclosureProps extends DataTablePartProps { readonly rowID?: DataTableGroupID; readonly disabled?: boolean }
/** The button that opens and closes a leaf row's detail; it carries `aria-expanded` and, while open, `aria-controls`. Inside an automatic row `rowID` is the row's. */
export interface DataTableDetailDisclosureProps extends DataTablePartProps { readonly rowID?: DataTableRowID; readonly disabled?: boolean }
/** The detail row of an open leaf row; inside the automatic body's `detail` slot `rowID` is the parent's. */
export interface DataTableDetailRowProps extends DataTablePartProps { readonly rowID?: DataTableRowID }
/** The one cell of a detail row, as wide as every visible column. */
export interface DataTableDetailCellProps extends DataTablePartProps { readonly rowID?: DataTableRowID }
export interface DataTableCellProps<Column extends string = string> extends DataTablePartProps { readonly rowID?: DataTableRowID | DataTableGroupID; readonly column: Column; /** Projects `aria-disabled`. */ readonly disabled?: boolean }
export interface DataTableEditorProps<Column extends string = string> extends DataTableCellProps<Column> {
  readonly parseValue?: (value: string) => TabularResult<TabularWireValue>
  /** Reads the value to commit from the element, in place of `parseValue`; a checkbox reads `checked` by default. */
  readonly readValue?: (element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => TabularResult<TabularWireValue>
  /** Whether focus in `node` still counts as inside the editor, for a popup the editor opens in a portal. */
  readonly ownsFocus?: (node: Node) => boolean
  /** What leaving the editor does: `commit` (default; an invalid draft is reverted), `cancel` or `keep`. */
  readonly blur?: 'commit' | 'cancel' | 'keep'
  /** `settle` (default) commits on Enter or a blur that commits; `change` also commits when the control reports a change. */
  readonly commitOn?: 'settle' | 'change'
}export interface DataTablePartSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> extends DataTableRootSlotProps<LeafCells, GroupCells> { readonly row?: DataTableViewRow<LeafCells, GroupCells>; readonly isGroup?: boolean }
export interface DataTableBodySlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> extends DataTableRootSlotProps<LeafCells, GroupCells>, TabularGroupSlotState { readonly row: DataTableViewRow<LeafCells, GroupCells>; readonly rowIndex: number; readonly isGroup: boolean }
export type DataTableProviderSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>
export type DataTableDetailDisclosureSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTablePartSlotProps<LeafCells, GroupCells>
export type DataTableDetailRowSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTablePartSlotProps<LeafCells, GroupCells>
export type DataTableDetailCellSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTablePartSlotProps<LeafCells, GroupCells>
export type DataTableCaptionProps = DataTablePartProps
export type DataTableHeaderProps = DataTablePartProps
export interface DataTableBodyProps extends DataTablePartProps, TabularAutomaticBodyProps {}
export type DataTableCaptionSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>; export type DataTableHeaderSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>; export type DataTableHeaderRowSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>; export type DataTableColumnHeaderSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>; export type DataTableSortTriggerSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>; export type DataTableFilterControlSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>; export type DataTableColumnResizeHandleSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>; export type DataTableRowSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>; export type DataTableSelectionControlSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTablePartSlotProps<LeafCells, GroupCells>; export type DataTableBulkSelectionControlSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTableRootSlotProps<LeafCells, GroupCells>; export type DataTableDisclosureSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTablePartSlotProps<LeafCells, GroupCells>; export type DataTableCellSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTablePartSlotProps<LeafCells, GroupCells> & TabularCellSlotState; export type DataTableEditorSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTablePartSlotProps<LeafCells, GroupCells> & TabularEditorSlotState

export interface DataTableComponents<LeafCells extends object, GroupCells extends object = LeafCells> {
  readonly Provider: TabularComponent<DataTableProviderProps, DataTableProviderSlotProps<LeafCells, GroupCells>>
  readonly Root: TabularComponent<DataTableRootProps, DataTableRootSlotProps<LeafCells, GroupCells>>
  readonly Caption: TabularComponent<DataTableCaptionProps, DataTableCaptionSlotProps<LeafCells, GroupCells>>
  readonly Header: TabularComponent<DataTableHeaderProps, DataTableHeaderSlotProps<LeafCells, GroupCells>>
  readonly HeaderRow: TabularComponent<DataTableHeaderRowProps, DataTableHeaderRowSlotProps<LeafCells, GroupCells>>
  readonly ColumnHeader: TabularComponent<DataTableColumnHeaderProps<DataTableColumnID<LeafCells, GroupCells>>, DataTableColumnHeaderSlotProps<LeafCells, GroupCells>>
  readonly SortTrigger: TabularComponent<DataTableSortTriggerProps<DataTableColumnID<LeafCells, GroupCells>>, DataTableSortTriggerSlotProps<LeafCells, GroupCells>>
  readonly FilterControl: TabularComponent<DataTableFilterControlProps<DataTableColumnID<LeafCells, GroupCells>>, DataTableFilterControlSlotProps<LeafCells, GroupCells>>
  readonly ColumnResizeHandle: TabularComponent<DataTableColumnResizeHandleProps<DataTableColumnID<LeafCells, GroupCells>>, DataTableColumnResizeHandleSlotProps<LeafCells, GroupCells>>
  readonly Body: TabularBodyComponent<DataTableBodyProps, DataTableRootSlotProps<LeafCells, GroupCells>, DataTableBodySlotProps<LeafCells, GroupCells>>
  readonly Row: TabularComponent<DataTableRowProps, DataTableRowSlotProps<LeafCells, GroupCells>>
  readonly SelectionControl: TabularComponent<DataTableSelectionControlProps, DataTableSelectionControlSlotProps<LeafCells, GroupCells>>
  readonly BulkSelectionControl: TabularComponent<DataTableBulkSelectionControlProps, DataTableBulkSelectionControlSlotProps<LeafCells, GroupCells>>
  readonly Disclosure: TabularComponent<DataTableDisclosureProps, DataTableDisclosureSlotProps<LeafCells, GroupCells>>
  readonly DetailDisclosure: TabularComponent<DataTableDetailDisclosureProps, DataTableDetailDisclosureSlotProps<LeafCells, GroupCells>>
  readonly DetailRow: TabularComponent<DataTableDetailRowProps, DataTableDetailRowSlotProps<LeafCells, GroupCells>>
  readonly DetailCell: TabularComponent<DataTableDetailCellProps, DataTableDetailCellSlotProps<LeafCells, GroupCells>>
  readonly Cell: TabularComponent<DataTableCellProps<DataTableColumnID<LeafCells, GroupCells>>, DataTableCellSlotProps<LeafCells, GroupCells>>
  readonly Editor: TabularComponent<DataTableEditorProps<DataTableColumnID<LeafCells, GroupCells>>, DataTableEditorSlotProps<LeafCells, GroupCells>>
}

const componentSuites = new WeakMap<object, Readonly<Record<string, Component>>>()
export function createDataTableComponents<LeafCells extends object, GroupCells extends object>(controller: DataTableController<LeafCells, GroupCells>): DataTableComponents<LeafCells, GroupCells> {
  return createTabularComponentSuite(parts, controller, componentSuites, 'DataTable', {
    Root: 'Root',
    Caption: 'Caption',
    Header: 'Header',
    HeaderRow: 'HeaderRow',
    ColumnHeader: 'ColumnHeader',
    SortTrigger: 'SortTrigger',
    FilterControl: 'FilterControl',
    ColumnResizeHandle: 'ColumnResizeHandle',
    Body: 'Body',
    Row: 'Row',
    SelectionControl: 'SelectionControl',
    BulkSelectionControl: 'BulkSelectionControl',
    Disclosure: 'Disclosure',
    DetailDisclosure: 'DetailDisclosure',
    DetailRow: 'DetailRow',
    DetailCell: 'DetailCell',
    Cell: 'Cell',
    Editor: 'Editor',
  }, publicKey) as unknown as DataTableComponents<LeafCells, GroupCells>
}

function assertExclusive(options: object, property: string): void {
  const values = options as Record<string, unknown>
  const fallback = `default${property[0]!.toUpperCase()}${property.slice(1)}`
  if (values[property] !== undefined && values[fallback] !== undefined) throw new TypeError(`${property} and ${fallback} are mutually exclusive.`)
}
function unwrapResult<T>(result: TabularResult<T>): T { if (!result.ok) throw new TypeError(result.error.message); return result.value }

export type { DataTableEvent, DataTableProjection, DataTableUpdate, SemanticDataTableController }
