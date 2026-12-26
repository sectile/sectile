import { getCurrentScope, onScopeDispose, toValue, watch, type Component, type ComputedRef, type InjectionKey, type ShallowRef } from 'vue'
import { connectDataGrid, type DataGridColumnSizeState as DOMDataGridColumnSizeState, type DataGridConnection, type DataGridDOMCommand, type TabularDOMClipboardOptions, type TabularDOMColumnMoveAnnouncement, type TabularDOMLoadAnnouncement, type TabularDOMCommitFailureAnnouncement, type TabularDOMEditRevertAnnouncement, type TabularDOMSelectionAnnouncement } from '@sectile/dom/tabular'
import {
  createDataGrid,
  type DataGridCellRange as DataGridCellRangeValue,
  type DataGridCommand as SemanticDataGridCommand,
  type DataGridControlledValues,
  type DataGridController as SemanticDataGridController,
  type DataGridCursorInput,
  type DataGridCursorState,
  type DataGridEditInput,
  type DataGridEditState,
  type DataGridEvent,
  type DataGridOptions as SemanticDataGridOptions,
  type DataGridProjection,
  type DataGridSpanSemantics,
  type DataGridState,
  type DataGridUpdate,
} from '@sectile/tabular/data-grid'
import type { TabularAcceptedViewState, TabularAccessState, TabularCellAddress, TabularCellRecord, TabularColumnState, TabularError, TabularGroupID, TabularHeaderNodeID, TabularLimits, TabularLoadStatus, TabularQuery, TabularQueryChangeDetails, TabularRequest, TabularRequestState, TabularResult, TabularRow, TabularRowID, TabularRowSelection, TabularSelectionMode, TabularSpanPolicies, TabularView, TabularViewResponse, TabularWireValue } from '@sectile/tabular'
import type { PrimitiveAs } from '../primitive.js'
import type { DataTableColumnID, DataTableGroupCellsFromSource, DataTableLeafCellsFromSource, DataTableReactiveInput, DataTableWritableRef } from './schema.js'
import { createTabularComponentSuite, type TabularAutomaticBodyProps, type TabularBodyComponent, type TabularComponent } from './tabular.components.js'
import { createTabularHost, createTabularParts, tabularGridPartAttributes, type HostConnection, type TabularCellSlotState, type TabularFilterControlConversion, type TabularGroupSlotState, type TabularHost } from './tabular.parts.js'
import { aliasVueProfileController, controlledValues, createVueProfileController, exportProfileRows, subscribeCellReload, type TabularCellReloadDetails, type VueProfileController, watchPageOwner } from './tabular.controller.js'
import type { TabularExportAdapter, TabularExportOptions } from '@sectile/tabular/interchange'
export type DataGridCellReloadDetails = TabularCellReloadDetails
export type DataGridCellReloadHandler = (details: DataGridCellReloadDetails) => void
export type { TabularCellSlotState as DataGridCellSlotState, TabularGroupSlotState as DataGridGroupSlotState } from './tabular.parts.js'
import { useProfile, type ProfileContext } from './tabular.context.js'
import { startingColumnSchema, useProfileSource, type SourceResolver, type SourceReturn } from './source.js'
import type { TabularValueCommitHandler } from '@sectile/dom/tabular'
import type { TabularEditorSlotState } from './tabular.parts.js'
export type { TabularEditorSlotState as DataGridEditorSlotState } from './tabular.parts.js'

export type DataGridQuery = TabularQuery
export type DataGridViewRow<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularRow<LeafCells, GroupCells>
export type DataGridView<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularView<DataGridViewRow<LeafCells, GroupCells>>
export type DataGridViewResponse<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularViewResponse<DataGridViewRow<LeafCells, GroupCells>>
export type DataGridRowSelection = TabularRowSelection
export type DataGridGroupID = TabularGroupID
export type DataGridRowID = TabularRowID
export type DataGridColumnState = TabularColumnState
export type DataGridAccessState = TabularAccessState
export type DataGridRequestState = TabularRequestState
export type DataGridAcceptedViewState<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularAcceptedViewState<DataGridViewRow<LeafCells, GroupCells>>
export type DataGridColumnSizeState = DOMDataGridColumnSizeState
export type DataGridLoadStatus = TabularLoadStatus
/** The words for one settled load, or null to stay silent; the root keeps a polite live region only when given one. */
export type DataGridLoadAnnouncer = (announcement: TabularDOMLoadAnnouncement) => string | null

export type DataGridColumnMoveAnnouncer = (announcement: TabularDOMColumnMoveAnnouncement) => string | null
/** The words for a range, page, all-matching or clear selection gesture, or null to stay silent. */
export type DataGridSelectionAnnouncer = (announcement: TabularDOMSelectionAnnouncement) => string | null
export type DataGridCommitFailureAnnouncer = (announcement: TabularDOMCommitFailureAnnouncement) => string | null
export type DataGridEditRevertAnnouncer = (announcement: TabularDOMEditRevertAnnouncement) => string | null
export type DataGridSemanticCommand = SemanticDataGridCommand
export type DataGridCommand = DataGridDOMCommand
export type DataGridError = TabularError
export type DataGridCommandHandler = (command: DataGridCommand) => void
export type DataGridErrorHandler = (error: DataGridError) => void
export type DataGridSourceErrorHandler = (error: unknown) => void
export type DataGridStatusChangeHandler = (status: DataGridLoadStatus) => void
export type DataGridQueryChangeDetails = TabularQueryChangeDetails
export type DataGridQueryChangeHandler = (value: DataGridQuery, details: DataGridQueryChangeDetails) => void
export type DataGridRowSelectionChangeHandler = (value: DataGridRowSelection) => void
export type DataGridColumnStateChangeHandler = (value: DataGridColumnState) => void
export type DataGridAccessStateChangeHandler = (value: DataGridAccessState) => void
export type DataGridDetailExpansionChangeHandler = (value: readonly DataGridRowID[]) => void
export type DataGridCursorChangeHandler =(value: DataGridCursorState) => void
export type DataGridEditStateChangeHandler = (value: DataGridEditState) => void
export type DataGridColumnSizeChangeHandler = (value: DataGridColumnSizeState) => void
export type DataGridCellRange = DataGridCellRangeValue
export type DataGridCellRangeChangeHandler = (value: DataGridCellRange | null) => void
export type DataGridClipboardOptions = TabularDOMClipboardOptions

export type DataGridSourceResolver<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = (request: TabularRequest, context: { readonly signal: AbortSignal }) => DataGridViewResponse<LeafCells, GroupCells> | Promise<DataGridViewResponse<LeafCells, GroupCells>>
type DataGridSourceResponse<Source extends SourceResolver> = Awaited<ReturnType<Source>>
export interface UseDataGridOptions<Source extends SourceResolver = DataGridSourceResolver> {
  readonly source: Source
  readonly sourceKey?: DataTableReactiveInput<string>
  readonly limits?: Partial<TabularLimits>
  /** The functions the columns' span fields name: equality for `rowSpan` and column spans for `colSpan`. */
  readonly spanPolicies?: TabularSpanPolicies
  /** How many rows can be selected: `multiple` (default), `single`, which replaces the selection and rejects every bulk gesture, or `none`. */
  readonly selectionMode?: TabularSelectionMode
  /** Rows for which this is false cannot be toggled, and ranges and the page leave them out. An all-matching selection holds them: whoever carries it out leaves them out. */
  readonly isRowSelectable?: (rowID: TabularRowID) => boolean
  /** `visual` (default) draws a merge and keeps every cell in the accessibility tree; `merged` states it with `aria-rowspan` and `aria-colspan` and omits covered cells. */
  readonly spanSemantics?: DataGridSpanSemantics
  /** Rows per aligned block a window access loads and retains; defaults to 100. */
  readonly windowBlockSize?: number
  /** How many sort rules a gesture may append before the lowest-priority rule gives way; defaults to `limits.maxSortRules`. */
  readonly sortRuleLimit?: number
  readonly initialView?: DataGridSourceResponse<Source>
  /** Milliseconds a request may stay pending before it fails with a retryable `TimeoutError`; unset, never. */
  readonly timeoutMs?: number
  readonly onSourceError?: DataGridSourceErrorHandler
  readonly onSourceStatusChange?: DataGridStatusChangeHandler
  /** Writes the edits a person commits; returning saves them, rejecting fails the request, and a rejection carrying `cells` fails only those. */
  readonly commitValue?: TabularValueCommitHandler
  /** Milliseconds a commit may stay pending before it fails with a `TimeoutError`; unset, never. */
  readonly commitTimeoutMs?: number
  /** Called once for each failed commit, with the handler's rejection or the timeout. */
  readonly onCommitError?: (error: unknown) => void
  /** Called when a cell asks to be loaded again, with the cell and the source generation it was shown under. */
  readonly onCellReload?: DataGridCellReloadHandler
  /** The leaf rows whose detail row is open. Controlled with `detailExpansion`, or started with `defaultDetailExpansion`. */
  readonly detailExpansion?: DataTableWritableRef<readonly DataGridRowID[]>; readonly defaultDetailExpansion?: readonly DataGridRowID[]; readonly onDetailExpansionChange?: DataGridDetailExpansionChangeHandler
  readonly query?: DataTableWritableRef<DataGridQuery>; readonly defaultQuery?: DataGridQuery; readonly onQueryChange?: DataGridQueryChangeHandler
  readonly rowSelection?: DataTableWritableRef<DataGridRowSelection>; readonly defaultRowSelection?: DataGridRowSelection; readonly onRowSelectionChange?: DataGridRowSelectionChangeHandler
  readonly columnState?: DataTableWritableRef<DataGridColumnState>; readonly defaultColumnState?: DataGridColumnState; readonly onColumnStateChange?: DataGridColumnStateChangeHandler
  readonly accessState?: DataTableWritableRef<DataGridAccessState>; readonly defaultAccessState?: DataGridAccessState; readonly onAccessStateChange?: DataGridAccessStateChangeHandler
  readonly cursor?: DataTableWritableRef<DataGridCursorState>; readonly defaultCursor?: DataGridCursorInput; readonly onCursorChange?: DataGridCursorChangeHandler
  readonly editState?: DataTableWritableRef<DataGridEditInput>; readonly defaultEditState?: DataGridEditInput; readonly onEditStateChange?: DataGridEditStateChangeHandler
  readonly columnSizeState?: DataTableWritableRef<Readonly<Record<string, number>>>; readonly defaultColumnSizeState?: Readonly<Record<string, number>>; readonly onColumnSizeStateChange?: DataGridColumnSizeChangeHandler
  readonly isCellDisabled?: SemanticDataGridOptions['isCellDisabled']
  /** Lets Shift with an arrow extend a cell range, and Shift+Space select the row. Defaults to false. */
  readonly cellSelection?: boolean
  /** Called when the cell range changes, with the new range or null. */
  readonly onCellRangeChange?: DataGridCellRangeChangeHandler
}
declare const dataGridSchema: unique symbol
export interface DataGridController<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> extends VueProfileController<DataGridState, DataGridEvent, SemanticDataGridCommand, DataGridControlledValues>, SourceReturn<DataGridSourceResolver<LeafCells, GroupCells>> { readonly [dataGridSchema]?: { readonly leaf: LeafCells; readonly group: GroupCells }; readonly acceptedViewState: ComputedRef<DataGridAcceptedViewState<LeafCells, GroupCells>>; readonly columnSizes: Readonly<ShallowRef<Readonly<Record<string, number>>>>; getProjection(): DataGridProjection }
const hosts = new WeakMap<object, TabularHost>()

export function useDataGrid<const Source extends SourceResolver, LeafCells extends object = DataTableLeafCellsFromSource<Source>, GroupCells extends object = DataTableGroupCellsFromSource<Source>>(options: UseDataGridOptions<Source>): DataGridController<LeafCells, GroupCells> {
  for (const property of ['query', 'rowSelection', 'columnState', 'accessState', 'detailExpansion', 'cursor', 'editState', 'columnSizeState']) assertExclusive(options, property)
  const semantic = createDataGrid({
    ...startingColumnSchema(options),
    ...(options.limits === undefined ? {} : { limits: options.limits }),
    ...(options.spanPolicies === undefined ? {} : { spanPolicies: options.spanPolicies }),
    ...(options.selectionMode === undefined ? {} : { selectionMode: options.selectionMode }),
    ...(options.isRowSelectable === undefined ? {} : { isRowSelectable: options.isRowSelectable }),
    ...(options.spanSemantics === undefined ? {} : { spanSemantics: options.spanSemantics }),
    ...(options.windowBlockSize === undefined ? {} : { windowBlockSize: options.windowBlockSize }),
    ...(options.sortRuleLimit === undefined ? {} : { sortRuleLimit: options.sortRuleLimit }),
    ...(options.isCellDisabled === undefined ? {} : { isCellDisabled: options.isCellDisabled }),
    ...(options.cellSelection === undefined ? {} : { cellSelection: options.cellSelection }),
    ...(options.onCellRangeChange === undefined ? {} : { onCellRangeChange: options.onCellRangeChange }),
    controlled: { query: options.query !== undefined, rowSelection: options.rowSelection !== undefined, columnState: options.columnState !== undefined, accessState: options.accessState !== undefined, expansion: false, detailExpansion: options.detailExpansion !== undefined, cursor: options.cursor !== undefined, edit: options.editState !== undefined },
    initialValues: {
      ...(options.query === undefined && options.defaultQuery === undefined ? {} : { query: options.query?.value ?? options.defaultQuery }),
      ...(options.rowSelection === undefined && options.defaultRowSelection === undefined ? {} : { rowSelection: options.rowSelection?.value ?? options.defaultRowSelection }),
      ...(options.columnState === undefined && options.defaultColumnState === undefined ? {} : { columnState: options.columnState?.value ?? options.defaultColumnState }),
      ...(options.accessState === undefined && options.defaultAccessState === undefined ? {} : { accessState: options.accessState?.value ?? options.defaultAccessState }),
      ...(options.detailExpansion === undefined && options.defaultDetailExpansion === undefined ? {} : { detailExpansion: options.detailExpansion?.value ?? options.defaultDetailExpansion }),
      ...(options.cursor === undefined && options.defaultCursor === undefined ? {} : { cursor: options.cursor?.value ?? options.defaultCursor }),
      ...(options.editState === undefined && options.defaultEditState === undefined ? {} : { edit: options.editState?.value ?? options.defaultEditState }),
    },
    ...(options.onQueryChange === undefined ? {} : { onQueryChange: options.onQueryChange }),
    ...(options.onRowSelectionChange === undefined ? {} : { onRowSelectionChange: options.onRowSelectionChange }),
    ...(options.onColumnStateChange === undefined ? {} : { onColumnStateChange: options.onColumnStateChange }),
    ...(options.onAccessStateChange === undefined ? {} : { onAccessStateChange: options.onAccessStateChange }),
    ...(options.onDetailExpansionChange === undefined ? {} : { onDetailExpansionChange: options.onDetailExpansionChange }),
    ...(options.onCursorChange === undefined ? {} : { onCursorChange: options.onCursorChange }),
    ...(options.onEditStateChange === undefined ? {} : { onEditStateChange: options.onEditStateChange }),
  })
  const base = createVueProfileController(semantic)
  const host = createTabularHost(Object.freeze({ ...(options.columnSizeState === undefined ? {} : { columnSizes: options.columnSizeState.value }), ...(options.defaultColumnSizeState === undefined ? {} : { defaultColumnSizes: options.defaultColumnSizeState }), ...(options.onColumnSizeStateChange === undefined ? {} : { onColumnSizesChange: options.onColumnSizeStateChange }) }))
  const controller = Object.freeze({
    ...base,
    columnSizes: host.columnSizes,
    getProjection: () => semantic.getProjection(),
  })
  aliasVueProfileController(controller, base)
  hosts.set(controller, host)
  if (options.initialView !== undefined) unwrap(controller.synchronizeView(options.initialView as DataGridViewResponse<LeafCells, GroupCells>))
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
  const sync = () => unwrap(controller.syncControlledValues(gridControlledValues(options)))
  for (const source of [options.query, options.rowSelection, options.columnState, options.accessState, options.detailExpansion, options.cursor, options.editState]) if (source !== undefined) stops.push(watch(() => source.value, sync))
  if (options.accessState !== undefined) stops.push(watchPageOwner(controller, sync))
  if (options.sourceKey !== undefined) stops.push(watch(() => toValue(options.sourceKey!), () => { unwrap(controller.dispatch({ type: 'replace-source' })) }))
  const rawDispose = controller.dispose
  const wrapped = Object.freeze({ ...controller, status: source.status, error: source.error, pagination: source.pagination, reload: source.reload, cancel: source.cancel, replaceResolver: (resolver: DataGridSourceResolver<LeafCells, GroupCells>) => source.replaceResolver(resolver as SourceResolver), dispose: () => { for (const stop of stops.splice(0)) stop(); source.dispose(); rawDispose() } }) as DataGridController<LeafCells, GroupCells>
  aliasVueProfileController(wrapped, controller); hosts.set(wrapped, host)
  if (options.columnSizeState !== undefined) stops.push(watch(() => options.columnSizeState!.value, (value) => {
    host.synchronizeColumnSizes(value, gridControlledValues(options))
  }, { deep: false }))
  if (getCurrentScope() !== undefined) onScopeDispose(wrapped.dispose)
  return wrapped
}

export interface DataGridContextValue extends Omit<ProfileContext<DataGridState, DataGridEvent, SemanticDataGridCommand, HostConnection>, 'connection' | 'idPrefix'> {}
const publicKey: InjectionKey<ProfileContext<DataGridState, DataGridEvent, SemanticDataGridCommand, HostConnection>> = Symbol('SectileDataGrid')
const privateKey: InjectionKey<ProfileContext<DataGridState, DataGridEvent, SemanticDataGridCommand, HostConnection>> = Symbol('SectileDataGridHost')
export function useDataGridContext(): DataGridContextValue { return useProfile(publicKey, 'useDataGridContext') }
const parts = createTabularParts({ profile: 'data-grid', prefix: 'DataGrid', publicKey, privateKey, attributes: tabularGridPartAttributes('data-grid'), connect: (element, controller, callbacks) => connectDataGrid({ controller: controller as DataGridController, root: element, idPrefix: callbacks.idPrefix, ...hosts.get(controller)?.getOptions(), ...(callbacks.onCommand === undefined ? {} : { onCommand: callbacks.onCommand as DataGridCommandHandler }), ...(callbacks.liveRegion === undefined ? {} : { liveRegion: callbacks.liveRegion }), ...(callbacks.clipboard === undefined ? {} : { clipboard: callbacks.clipboard }), onSnapshotChange: callbacks.onSnapshotChange }) as unknown as HostConnection, connectionChanged: (controller, connection) => hosts.get(controller)?.connectionChanged(connection), startingColumnSizes: (controller) => hosts.get(controller)?.startingColumnSizes() })

function gridControlledValues(options: UseDataGridOptions): DataGridControlledValues {
  return Object.freeze({
    ...controlledValues(options),
    ...(options.cursor === undefined ? {} : { cursor: options.cursor.value }),
    ...(options.editState === undefined ? {} : { edit: options.editState.value }),
  })
}

export type DataGridExportOptions = Omit<TabularExportOptions, 'resolve'>

/**
 * Writes the grid's rows to an export adapter a chunk at a time (`exportTabular`). The grid's own source answers the
 * windows and the selected rows the export asks for, so `resolve` is not an option here.
 */
export function exportDataGrid<Out, LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells>(controller: DataGridController<LeafCells, GroupCells>, adapter: TabularExportAdapter<Out>, options?: DataGridExportOptions): Promise<TabularResult<Out>> {
  return exportProfileRows(controller as unknown as VueProfileController<DataGridState, DataGridEvent, SemanticDataGridCommand>, adapter, options)
}

export interface DataGridProviderProps {}
export interface DataGridRootProps { readonly onCommand?: DataGridCommandHandler; readonly onError?: DataGridErrorHandler; /** Copy and paste of the cell range through the system clipboard, bound when the root connects; omitted, the grid binds no clipboard listener. */ readonly clipboard?: DataGridClipboardOptions; /** Words for each settled load; given, the root keeps a polite live region and writes them there, and null stays silent. */ readonly announce?: DataGridLoadAnnouncer; /** Words for each column move, such as "Name, column 2 of 5"; given, the root keeps the same polite live region, and null stays silent. */ readonly announceColumnMove?: DataGridColumnMoveAnnouncer; /** Words for a range, page, all-matching or clear selection gesture; given, the root keeps the same polite live region, and null stays silent. */ readonly announceSelection?: DataGridSelectionAnnouncer; /** Words for edits the source refused while the person was in another cell; given, the root keeps the same polite live region, and null stays silent. */ readonly announceCommitFailure?: DataGridCommitFailureAnnouncer; /** Words for an edit given up because leaving its editor could not commit an invalid value; given, the root keeps the same polite live region, and null stays silent. */ readonly announceEditReverted?: DataGridEditRevertAnnouncer; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface DataGridRootSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> { readonly acceptedViewState: DataGridAcceptedViewState<LeafCells, GroupCells>; readonly requestState: DataGridRequestState; readonly query: DataGridQuery; readonly rowSelection: DataGridRowSelection; readonly columnState: DataGridColumnState; /** The visible columns in display order: start pins, then the rest, then end pins. */ readonly columns: readonly DataTableColumnID<LeafCells, GroupCells>[]; readonly accessState: DataGridAccessState; /** The leaf rows whose detail row is open. */ readonly detailExpansion: readonly DataGridRowID[]; readonly cursor: DataGridCursorState; readonly editState: DataGridEditState; readonly rows: readonly DataGridViewRow<LeafCells, GroupCells>[] }
export interface DataGridRootExpose<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> {
  readonly controller: DataGridController<LeafCells, GroupCells>
  refresh(): void
  /** Puts focus on the current cell, or on the root while there is none. */
  focusCurrent(): void
  /** Asks the host to reveal a projected cell, as the `request-reveal-cell` command; false when it is not projected. */
  requestRevealCell(cell: TabularCellAddress): boolean
}
export interface DataGridPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export type DataGridHeaderRowProps = DataGridPartProps
export type DataGridColumnHeaderProps<Column extends string = string> = DataGridPartProps & (
  /** `reorderable` lets a person drag the header, or move it with Alt and the arrow, Home and End keys. */
  | { readonly column: Column; readonly header?: never; readonly reorderable?: boolean }
  | { readonly header: TabularHeaderNodeID; readonly column?: never; readonly reorderable?: never }
)
export interface DataGridSortTriggerProps<Column extends string = string> extends DataGridPartProps { readonly column: Column }
export type DataGridFilterControlProps<Column extends string = string> = DataGridPartProps & TabularFilterControlConversion & ({ readonly scope: 'global'; readonly id: string; readonly predicate: string } | { readonly scope: 'column'; readonly column: Column; readonly id: string; readonly predicate: string })
export interface DataGridColumnResizeHandleProps<Column extends string = string> extends DataGridPartProps { readonly column: Column; /** Pixels one arrow key changes the column by; Shift changes it by four steps. */ readonly step?: number; /** Whether Enter or a double click fits the column to its content; defaults to the column's `autoSize`. */ readonly autoSize?: boolean }
/** `disabled` projects `aria-disabled` and keeps Space from toggling the row; leaving a row out of ranges and bulk selection comes only from `isRowSelectable`. */
export interface DataGridRowProps extends DataGridPartProps { readonly rowID: DataGridRowID; readonly disabled?: boolean }
export interface DataGridRowSelectionControlProps extends DataGridPartProps { readonly rowID?: DataGridRowID; readonly disabled?: boolean }
export interface DataGridBulkSelectionControlProps extends DataGridPartProps { /** `visible-rows` is the current page, or the loaded blocks of a window. */ readonly target: { readonly kind: 'all-matching' } | { readonly kind: 'visible-rows' } | { readonly kind: 'group-leaves'; readonly groupID: DataGridGroupID }; readonly disabled?: boolean; readonly groupSelection?: import('@sectile/tabular').TabularGroupSelectionAggregate | null }
export interface DataGridCellProps<Column extends string = string> extends DataGridPartProps { readonly rowID?: DataGridRowID; readonly column: Column; /** Projects `aria-disabled` and keeps a click from making the cell current; arrow keys skip it only through `isCellDisabled`. */ readonly disabled?: boolean }
export interface DataGridEditorProps<Column extends string = string> extends DataGridCellProps<Column> {
  readonly parseValue?: (value: string) => TabularResult<TabularWireValue>
  /** Reads the value to commit from the element, in place of `parseValue`; a checkbox reads `checked` by default. */
  readonly readValue?: (element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => TabularResult<TabularWireValue>
  /** Whether focus in `node` still counts as inside the editor, for a popup the editor opens in a portal. */
  readonly ownsFocus?: (node: Node) => boolean
  /** What leaving the editor does: `commit` (default; an invalid draft is reverted), `cancel` or `keep`. */
  readonly blur?: 'commit' | 'cancel' | 'keep'
  /** `settle` (default) commits on Enter or a blur that commits; `change` also commits when the control reports a change. */
  readonly commitOn?: 'settle' | 'change'
}
/** The message that explains why an edit cannot commit; the editor's `aria-errormessage` names it. */
export interface DataGridEditorErrorProps<Column extends string = string> extends DataGridCellProps<Column> {}
export type DataGridEditorErrorSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridPartSlotProps<LeafCells, GroupCells> & TabularEditorSlotState
/** The button that opens and closes a leaf row's detail; it carries `aria-expanded` and, while open, `aria-controls`. Inside an automatic row `rowID` is the row's. */
export interface DataGridDetailDisclosureProps extends DataGridPartProps { readonly rowID?: DataGridRowID; readonly disabled?: boolean }
/** The detail row of an open leaf row; inside the automatic body's `detail` slot `rowID` is the parent's. */
export interface DataGridDetailRowProps extends DataGridPartProps { readonly rowID?: DataGridRowID }
/** The one cell of a detail row: it spans every column and is the cursor's stop on the row. Enter or F2 moves focus into its content and Escape returns. */
export interface DataGridDetailCellProps extends DataGridPartProps { readonly rowID?: DataGridRowID }
export type DataGridHeaderProps = DataGridPartProps; export interface DataGridBodyProps extends DataGridPartProps, TabularAutomaticBodyProps {} export interface DataGridPartSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> extends DataGridRootSlotProps<LeafCells, GroupCells> { readonly row?: DataGridViewRow<LeafCells, GroupCells>; readonly isGroup?: boolean } export type DataGridProviderSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridRootSlotProps<LeafCells, GroupCells>
export interface DataGridBodySlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> extends DataGridRootSlotProps<LeafCells, GroupCells>, TabularGroupSlotState { readonly row: DataGridViewRow<LeafCells, GroupCells>; readonly rowIndex: number; readonly isGroup: boolean }
export type DataGridHeaderSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridRootSlotProps<LeafCells, GroupCells>; export type DataGridHeaderRowSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridRootSlotProps<LeafCells, GroupCells>; export type DataGridColumnHeaderSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridRootSlotProps<LeafCells, GroupCells>; export type DataGridSortTriggerSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridRootSlotProps<LeafCells, GroupCells>; export type DataGridFilterControlSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridRootSlotProps<LeafCells, GroupCells>; export type DataGridColumnResizeHandleSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridRootSlotProps<LeafCells, GroupCells>; export type DataGridRowSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridRootSlotProps<LeafCells, GroupCells>; export type DataGridRowSelectionControlSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridPartSlotProps<LeafCells, GroupCells>; export type DataGridBulkSelectionControlSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridRootSlotProps<LeafCells, GroupCells>; export type DataGridCellSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridPartSlotProps<LeafCells, GroupCells> & TabularCellSlotState; export type DataGridEditorSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataGridPartSlotProps<LeafCells, GroupCells> & TabularEditorSlotState

export interface DataGridComponents<LeafCells extends object, GroupCells extends object = LeafCells> {
  readonly Provider: TabularComponent<DataGridProviderProps, DataGridProviderSlotProps<LeafCells, GroupCells>>
  readonly Root: TabularComponent<DataGridRootProps, DataGridRootSlotProps<LeafCells, GroupCells>>
  readonly Header: TabularComponent<DataGridHeaderProps, DataGridHeaderSlotProps<LeafCells, GroupCells>>
  readonly HeaderRow: TabularComponent<DataGridHeaderRowProps, DataGridHeaderRowSlotProps<LeafCells, GroupCells>>
  readonly ColumnHeader: TabularComponent<DataGridColumnHeaderProps<DataTableColumnID<LeafCells, GroupCells>>, DataGridColumnHeaderSlotProps<LeafCells, GroupCells>>
  readonly SortTrigger: TabularComponent<DataGridSortTriggerProps<DataTableColumnID<LeafCells, GroupCells>>, DataGridSortTriggerSlotProps<LeafCells, GroupCells>>
  readonly FilterControl: TabularComponent<DataGridFilterControlProps<DataTableColumnID<LeafCells, GroupCells>>, DataGridFilterControlSlotProps<LeafCells, GroupCells>>
  readonly ColumnResizeHandle: TabularComponent<DataGridColumnResizeHandleProps<DataTableColumnID<LeafCells, GroupCells>>, DataGridColumnResizeHandleSlotProps<LeafCells, GroupCells>>
  readonly Body: TabularBodyComponent<DataGridBodyProps, DataGridRootSlotProps<LeafCells, GroupCells>, DataGridBodySlotProps<LeafCells, GroupCells>>
  readonly Row: TabularComponent<DataGridRowProps, DataGridRowSlotProps<LeafCells, GroupCells>>
  readonly RowSelectionControl: TabularComponent<DataGridRowSelectionControlProps, DataGridRowSelectionControlSlotProps<LeafCells, GroupCells>>
  readonly BulkSelectionControl: TabularComponent<DataGridBulkSelectionControlProps, DataGridBulkSelectionControlSlotProps<LeafCells, GroupCells>>
  readonly DetailDisclosure: TabularComponent<DataGridDetailDisclosureProps, DataGridPartSlotProps<LeafCells, GroupCells>>
  readonly DetailRow: TabularComponent<DataGridDetailRowProps, DataGridPartSlotProps<LeafCells, GroupCells>>
  readonly DetailCell: TabularComponent<DataGridDetailCellProps, DataGridPartSlotProps<LeafCells, GroupCells>>
  readonly Cell: TabularComponent<DataGridCellProps<DataTableColumnID<LeafCells, GroupCells>>, DataGridCellSlotProps<LeafCells, GroupCells>>
  readonly Editor: TabularComponent<DataGridEditorProps<DataTableColumnID<LeafCells, GroupCells>>, DataGridEditorSlotProps<LeafCells, GroupCells>>
  /** Explains why the edit of its cell cannot commit or that the source changed under it; hidden while the edit has neither, and named by the editor's `aria-errormessage`. */
  readonly EditorError: TabularComponent<DataGridEditorErrorProps<DataTableColumnID<LeafCells, GroupCells>>, DataGridEditorErrorSlotProps<LeafCells, GroupCells>>
}

const componentSuites = new WeakMap<object, Readonly<Record<string, Component>>>()
export function createDataGridComponents<LeafCells extends object, GroupCells extends object>(controller: DataGridController<LeafCells, GroupCells>): DataGridComponents<LeafCells, GroupCells> {
  return createTabularComponentSuite(parts, controller, componentSuites, 'DataGrid', {
    Root: 'Root',
    Header: 'Header',
    HeaderRow: 'HeaderRow',
    ColumnHeader: 'ColumnHeader',
    SortTrigger: 'SortTrigger',
    FilterControl: 'FilterControl',
    ColumnResizeHandle: 'ColumnResizeHandle',
    Body: 'Body',
    Row: 'Row',
    RowSelectionControl: 'SelectionControl',
    BulkSelectionControl: 'BulkSelectionControl',
    DetailDisclosure: 'DetailDisclosure',
    DetailRow: 'DetailRow',
    DetailCell: 'DetailCell',
    Cell: 'Cell',
    Editor: 'Editor',
    EditorError: 'EditorError',
  }, publicKey) as unknown as DataGridComponents<LeafCells, GroupCells>
}

function assertExclusive(options: object, property: string): void { const values = options as Record<string, unknown>; const fallback = `default${property[0]!.toUpperCase()}${property.slice(1)}`; if (values[property] !== undefined && values[fallback] !== undefined) throw new TypeError(`${property} and ${fallback} are mutually exclusive.`) }
function unwrap<T>(result: TabularResult<T>): T { if (!result.ok) throw new TypeError(result.error.message); return result.value }
export type { DataGridCursorState, DataGridEditInput, DataGridEditState, DataGridEvent, DataGridProjection, DataGridState, DataGridUpdate, SemanticDataGridController }
