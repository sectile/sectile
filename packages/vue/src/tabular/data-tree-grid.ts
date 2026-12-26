import { getCurrentScope, onScopeDispose, toValue, watch, type Component, type ComputedRef, type InjectionKey, type ShallowRef } from 'vue'
import { connectDataTreeGrid, type DataTreeGridColumnSizeState as DOMDataTreeGridColumnSizeState, type DataTreeGridDOMCommand, type TabularDOMClipboardOptions, type TabularDOMColumnMoveAnnouncement, type TabularDOMLoadAnnouncement, type TabularDOMCommitFailureAnnouncement, type TabularDOMEditRevertAnnouncement, type TabularDOMSelectionAnnouncement } from '@sectile/dom/tabular'
import {
  createDataTreeGrid,
  type DataTreeGridCellRange as DataTreeGridCellRangeValue,
  type DataTreeGridCommand as SemanticDataTreeGridCommand,
  type DataTreeGridControlledValues,
  type DataTreeGridController as SemanticDataTreeGridController,
  type DataTreeGridCursorInput,
  type DataTreeGridCursorState,
  type DataTreeGridEditInput,
  type DataTreeGridEditState,
  type DataTreeGridEvent,
  type DataTreeGridExpansionState,
  type DataTreeGridOptions as SemanticDataTreeGridOptions,
  type DataTreeGridProjection,
  type DataTreeGridSpanSemantics,
  type DataTreeGridState,
  type DataTreeGridUpdate,
} from '@sectile/tabular/data-tree-grid'
import type { TabularAcceptedViewState, TabularAccessState, TabularCellAddress, TabularCellRecord, TabularColumnState, TabularError, TabularGroupID, TabularHeaderNodeID, TabularLimits, TabularLoadStatus, TabularQuery, TabularQueryChangeDetails, TabularRequest, TabularRequestState, TabularResult, TabularRow, TabularRowID, TabularRowSelection, TabularSelectionMode, TabularSpanPolicies, TabularView, TabularViewResponse, TabularWireValue } from '@sectile/tabular'
import type { PrimitiveAs } from '../primitive.js'
import type { DataTableColumnID, DataTableGroupCellsFromSource, DataTableLeafCellsFromSource, DataTableReactiveInput, DataTableWritableRef } from './schema.js'
import { createTabularComponentSuite, type TabularAutomaticBodyProps, type TabularBodyComponent, type TabularComponent } from './tabular.components.js'
import { createTabularHost, createTabularParts, tabularGridPartAttributes, type HostConnection, type TabularCellSlotState, type TabularFilterControlConversion, type TabularGroupSlotState, type TabularHost } from './tabular.parts.js'
import { aliasVueProfileController, controlledValues, createVueProfileController, exportProfileRows, subscribeCellReload, type TabularCellReloadDetails, type VueProfileController, watchPageOwner } from './tabular.controller.js'
import type { TabularExportAdapter, TabularExportOptions } from '@sectile/tabular/interchange'
export type DataTreeGridCellReloadDetails = TabularCellReloadDetails
export type DataTreeGridCellReloadHandler = (details: DataTreeGridCellReloadDetails) => void
export type { TabularCellSlotState as DataTreeGridCellSlotState, TabularGroupSlotState as DataTreeGridGroupSlotState } from './tabular.parts.js'
import { useProfile, type ProfileContext } from './tabular.context.js'
import { startingColumnSchema, useProfileSource, type SourceResolver, type SourceReturn } from './source.js'
import type { TabularValueCommitHandler } from '@sectile/dom/tabular'
import type { TabularEditorSlotState } from './tabular.parts.js'
export type { TabularEditorSlotState as DataTreeGridEditorSlotState } from './tabular.parts.js'

export type DataTreeGridQuery = TabularQuery; export type DataTreeGridViewRow<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularRow<LeafCells, GroupCells>; export type DataTreeGridView<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularView<DataTreeGridViewRow<LeafCells, GroupCells>>; export type DataTreeGridViewResponse<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularViewResponse<DataTreeGridViewRow<LeafCells, GroupCells>>
export type DataTreeGridRowSelection = TabularRowSelection; export type DataTreeGridGroupID = TabularGroupID; export type DataTreeGridRowID = TabularRowID
export type DataTreeGridColumnState = TabularColumnState; export type DataTreeGridAccessState = TabularAccessState
export type DataTreeGridRequestState = TabularRequestState; export type DataTreeGridAcceptedViewState<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = TabularAcceptedViewState<DataTreeGridViewRow<LeafCells, GroupCells>>
export type DataTreeGridColumnSizeState = DOMDataTreeGridColumnSizeState; export type DataTreeGridLoadStatus = TabularLoadStatus
/** The words for one settled load, or null to stay silent; the root keeps a polite live region only when given one. */
export type DataTreeGridLoadAnnouncer = (announcement: TabularDOMLoadAnnouncement) => string | null

export type DataTreeGridColumnMoveAnnouncer = (announcement: TabularDOMColumnMoveAnnouncement) => string | null
/** The words for a range, page, all-matching or clear selection gesture, or null to stay silent. */
export type DataTreeGridSelectionAnnouncer = (announcement: TabularDOMSelectionAnnouncement) => string | null
export type DataTreeGridCommitFailureAnnouncer = (announcement: TabularDOMCommitFailureAnnouncement) => string | null
export type DataTreeGridEditRevertAnnouncer = (announcement: TabularDOMEditRevertAnnouncement) => string | null
export type DataTreeGridSemanticCommand = SemanticDataTreeGridCommand; export type DataTreeGridCommand = DataTreeGridDOMCommand; export type DataTreeGridError = TabularError
export type DataTreeGridCommandHandler = (command: DataTreeGridCommand) => void; export type DataTreeGridErrorHandler = (error: DataTreeGridError) => void
export type DataTreeGridSourceErrorHandler = (error: unknown) => void; export type DataTreeGridStatusChangeHandler = (status: DataTreeGridLoadStatus) => void
export type DataTreeGridQueryChangeDetails = TabularQueryChangeDetails; export type DataTreeGridQueryChangeHandler = (value: DataTreeGridQuery, details: DataTreeGridQueryChangeDetails) => void; export type DataTreeGridRowSelectionChangeHandler = (value: DataTreeGridRowSelection) => void
export type DataTreeGridColumnStateChangeHandler = (value: DataTreeGridColumnState) => void; export type DataTreeGridAccessStateChangeHandler = (value: DataTreeGridAccessState) => void
export type DataTreeGridDetailExpansionChangeHandler = (value: readonly DataTreeGridRowID[]) => void
export type DataTreeGridExpansionChangeHandler = (value: readonly DataTreeGridGroupID[]) => void; export type DataTreeGridCursorChangeHandler = (value: DataTreeGridCursorState) => void
export type DataTreeGridEditStateChangeHandler = (value: DataTreeGridEditState) => void; export type DataTreeGridColumnSizeChangeHandler = (value: DataTreeGridColumnSizeState) => void

export type DataTreeGridSourceResolver<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = (request: TabularRequest, context: { readonly signal: AbortSignal }) => DataTreeGridViewResponse<LeafCells, GroupCells> | Promise<DataTreeGridViewResponse<LeafCells, GroupCells>>
type DataTreeGridSourceResponse<Source extends SourceResolver> = Awaited<ReturnType<Source>>
export interface UseDataTreeGridOptions<Source extends SourceResolver = DataTreeGridSourceResolver> {
  readonly source: Source; readonly sourceKey?: DataTableReactiveInput<string>; readonly limits?: Partial<TabularLimits>; /** The functions the columns' span fields name: equality for `rowSpan` and column spans for `colSpan`. */ readonly spanPolicies?: TabularSpanPolicies; /** How many rows can be selected: `multiple` (default), `single`, which replaces the selection and rejects every bulk gesture, or `none`. */ readonly selectionMode?: TabularSelectionMode; /** Rows for which this is false cannot be toggled, and ranges and the page leave them out. An all-matching selection holds them: whoever carries it out leaves them out. */ readonly isRowSelectable?: (rowID: TabularRowID) => boolean; /** `visual` (default) draws a merge and keeps every cell in the accessibility tree; `merged` states it with `aria-rowspan` and `aria-colspan` and omits covered cells. */ readonly spanSemantics?: DataTreeGridSpanSemantics; /** Rows per aligned block a window access loads and retains; defaults to 100. */ readonly windowBlockSize?: number; /** How many sort rules a gesture may append before the lowest-priority rule gives way; defaults to `limits.maxSortRules`. */ readonly sortRuleLimit?: number; readonly initialView?: DataTreeGridSourceResponse<Source>; /** Milliseconds a request may stay pending before it fails with a retryable `TimeoutError`; unset, never. */ readonly timeoutMs?: number; readonly onSourceError?: DataTreeGridSourceErrorHandler; readonly onSourceStatusChange?: DataTreeGridStatusChangeHandler
  /** Writes the edits a person commits; returning saves them, rejecting fails the request, and a rejection carrying `cells` fails only those. */
  readonly commitValue?: TabularValueCommitHandler
  /** Milliseconds a commit may stay pending before it fails with a `TimeoutError`; unset, never. */
  readonly commitTimeoutMs?: number
  /** Called once for each failed commit, with the handler's rejection or the timeout. */
  readonly onCommitError?: (error: unknown) => void
  /** Called when a cell asks to be loaded again, with the cell and the source generation it was shown under. */
  readonly onCellReload?: DataTreeGridCellReloadHandler
  /** The leaf rows whose detail row is open. Controlled with `detailExpansion`, or started with `defaultDetailExpansion`. */
  readonly detailExpansion?: DataTableWritableRef<readonly DataTreeGridRowID[]>; readonly defaultDetailExpansion?: readonly DataTreeGridRowID[]; readonly onDetailExpansionChange?: DataTreeGridDetailExpansionChangeHandler
  readonly query?: DataTableWritableRef<DataTreeGridQuery>; readonly defaultQuery?: DataTreeGridQuery; readonly onQueryChange?: DataTreeGridQueryChangeHandler
  readonly rowSelection?: DataTableWritableRef<DataTreeGridRowSelection>; readonly defaultRowSelection?: DataTreeGridRowSelection; readonly onRowSelectionChange?: DataTreeGridRowSelectionChangeHandler
  readonly columnState?: DataTableWritableRef<DataTreeGridColumnState>; readonly defaultColumnState?: DataTreeGridColumnState; readonly onColumnStateChange?: DataTreeGridColumnStateChangeHandler
  readonly accessState?: DataTableWritableRef<DataTreeGridAccessState>; readonly defaultAccessState?: DataTreeGridAccessState; readonly onAccessStateChange?: DataTreeGridAccessStateChangeHandler
  readonly expansion?: DataTableWritableRef<readonly DataTreeGridGroupID[]>; readonly defaultExpansion?: readonly DataTreeGridGroupID[]; readonly onExpansionChange?: DataTreeGridExpansionChangeHandler
  readonly cursor?: DataTableWritableRef<DataTreeGridCursorState>; readonly defaultCursor?: DataTreeGridCursorInput; readonly onCursorChange?: DataTreeGridCursorChangeHandler
  readonly editState?: DataTableWritableRef<DataTreeGridEditInput>; readonly defaultEditState?: DataTreeGridEditInput; readonly onEditStateChange?: DataTreeGridEditStateChangeHandler
  readonly columnSizeState?: DataTableWritableRef<Readonly<Record<string, number>>>; readonly defaultColumnSizeState?: Readonly<Record<string, number>>; readonly onColumnSizeStateChange?: DataTreeGridColumnSizeChangeHandler
  readonly isCellDisabled?: SemanticDataTreeGridOptions['isCellDisabled']
  /** Lets Shift with an arrow extend a cell range, and Shift+Space select the row. Defaults to false. */
  readonly cellSelection?: boolean
  /** Called when the cell range changes, with the new range or null. */
  readonly onCellRangeChange?: DataTreeGridCellRangeChangeHandler
}
export type DataTreeGridCellRange = DataTreeGridCellRangeValue
export type DataTreeGridCellRangeChangeHandler = (value: DataTreeGridCellRange | null) => void
export type DataTreeGridClipboardOptions = TabularDOMClipboardOptions
export type DataTreeGridExportOptions = Omit<TabularExportOptions, 'resolve'>

/**
 * Writes the grid's rows to an export adapter a chunk at a time (`exportTabular`). The grid's own source answers the
 * windows and the selected rows the export asks for, so `resolve` is not an option here. Group rows are never written.
 */
export function exportDataTreeGrid<Out, LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells>(controller: DataTreeGridController<LeafCells, GroupCells>, adapter: TabularExportAdapter<Out>, options?: DataTreeGridExportOptions): Promise<TabularResult<Out>> {
  return exportProfileRows(controller as unknown as VueProfileController<DataTreeGridState, DataTreeGridEvent, SemanticDataTreeGridCommand>, adapter, options)
}
declare const dataTreeGridSchema: unique symbol
export interface DataTreeGridController<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> extends VueProfileController<DataTreeGridState, DataTreeGridEvent, SemanticDataTreeGridCommand, DataTreeGridControlledValues>, SourceReturn<DataTreeGridSourceResolver<LeafCells, GroupCells>> { readonly [dataTreeGridSchema]?: { readonly leaf: LeafCells; readonly group: GroupCells }; readonly acceptedViewState: ComputedRef<DataTreeGridAcceptedViewState<LeafCells, GroupCells>>; readonly columnSizes: Readonly<ShallowRef<Readonly<Record<string, number>>>>; getProjection(): DataTreeGridProjection }
const hosts = new WeakMap<object, TabularHost>()
export function useDataTreeGrid<const Source extends SourceResolver, LeafCells extends object = DataTableLeafCellsFromSource<Source>, GroupCells extends object = DataTableGroupCellsFromSource<Source>>(options: UseDataTreeGridOptions<Source>): DataTreeGridController<LeafCells, GroupCells> {
  for (const property of ['query', 'rowSelection', 'columnState', 'accessState', 'expansion', 'detailExpansion', 'cursor', 'editState', 'columnSizeState']) assertExclusive(options, property)
  const semantic = createDataTreeGrid({
    ...startingColumnSchema(options), ...(options.limits === undefined ? {} : { limits: options.limits }), ...(options.spanPolicies === undefined ? {} : { spanPolicies: options.spanPolicies }), ...(options.selectionMode === undefined ? {} : { selectionMode: options.selectionMode }), ...(options.isRowSelectable === undefined ? {} : { isRowSelectable: options.isRowSelectable }), ...(options.spanSemantics === undefined ? {} : { spanSemantics: options.spanSemantics }), ...(options.windowBlockSize === undefined ? {} : { windowBlockSize: options.windowBlockSize }), ...(options.sortRuleLimit === undefined ? {} : { sortRuleLimit: options.sortRuleLimit }), ...(options.isCellDisabled === undefined ? {} : { isCellDisabled: options.isCellDisabled }),
    ...(options.cellSelection === undefined ? {} : { cellSelection: options.cellSelection }),
    ...(options.onCellRangeChange === undefined ? {} : { onCellRangeChange: options.onCellRangeChange }),
    controlled: { query: options.query !== undefined, rowSelection: options.rowSelection !== undefined, columnState: options.columnState !== undefined, accessState: options.accessState !== undefined, expansion: options.expansion !== undefined, detailExpansion: options.detailExpansion !== undefined, cursor: options.cursor !== undefined, edit: options.editState !== undefined },
    initialValues: {
      ...(options.query === undefined && options.defaultQuery === undefined ? {} : { query: options.query?.value ?? options.defaultQuery }),
      ...(options.rowSelection === undefined && options.defaultRowSelection === undefined ? {} : { rowSelection: options.rowSelection?.value ?? options.defaultRowSelection }),
      ...(options.columnState === undefined && options.defaultColumnState === undefined ? {} : { columnState: options.columnState?.value ?? options.defaultColumnState }),
      ...(options.accessState === undefined && options.defaultAccessState === undefined ? {} : { accessState: options.accessState?.value ?? options.defaultAccessState }),
      ...(options.expansion === undefined && options.defaultExpansion === undefined ? {} : { expansion: options.expansion?.value ?? options.defaultExpansion }),
      ...(options.detailExpansion === undefined && options.defaultDetailExpansion === undefined ? {} : { detailExpansion: options.detailExpansion?.value ?? options.defaultDetailExpansion }),
      ...(options.cursor === undefined && options.defaultCursor === undefined ? {} : { cursor: options.cursor?.value ?? options.defaultCursor }),
      ...(options.editState === undefined && options.defaultEditState === undefined ? {} : { edit: options.editState?.value ?? options.defaultEditState }),
    },
    ...(options.onQueryChange === undefined ? {} : { onQueryChange: options.onQueryChange }), ...(options.onRowSelectionChange === undefined ? {} : { onRowSelectionChange: options.onRowSelectionChange }), ...(options.onColumnStateChange === undefined ? {} : { onColumnStateChange: options.onColumnStateChange }), ...(options.onAccessStateChange === undefined ? {} : { onAccessStateChange: options.onAccessStateChange }), ...(options.onExpansionChange === undefined ? {} : { onExpansionChange: options.onExpansionChange }), ...(options.onDetailExpansionChange === undefined ? {} : { onDetailExpansionChange: options.onDetailExpansionChange }), ...(options.onCursorChange === undefined ? {} : { onCursorChange: options.onCursorChange }), ...(options.onEditStateChange === undefined ? {} : { onEditStateChange: options.onEditStateChange }),
  })
  const base = createVueProfileController(semantic)
  const host = createTabularHost(Object.freeze({ ...(options.columnSizeState === undefined ? {} : { columnSizes: options.columnSizeState.value }), ...(options.defaultColumnSizeState === undefined ? {} : { defaultColumnSizes: options.defaultColumnSizeState }), ...(options.onColumnSizeStateChange === undefined ? {} : { onColumnSizesChange: options.onColumnSizeStateChange }) }))
  const controller = Object.freeze({ ...base,
    columnSizes: host.columnSizes,
    getProjection: () => semantic.getProjection(),
  }); aliasVueProfileController(controller, base)
  hosts.set(controller, host)
  if (options.initialView !== undefined) unwrap(controller.synchronizeView(options.initialView as DataTreeGridViewResponse<LeafCells, GroupCells>))
  const source = useProfileSource(controller, options.source, { ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }), ...(options.onSourceError === undefined ? {} : { onError: options.onSourceError }), ...(options.onSourceStatusChange === undefined ? {} : { onStatusChange: options.onSourceStatusChange }), ...(options.commitValue === undefined ? {} : { commitValue: options.commitValue }), ...(options.commitTimeoutMs === undefined ? {} : { commitTimeoutMs: options.commitTimeoutMs }), ...(options.onCommitError === undefined ? {} : { onCommitError: options.onCommitError }) })
  const stops: Array<() => void> = []
  if (options.onCellReload !== undefined) stops.push(subscribeCellReload(controller, options.onCellReload))
  const sync = () => unwrap(controller.syncControlledValues(treeGridControlledValues(options)))
  for (const source of [options.query, options.rowSelection, options.columnState, options.accessState, options.expansion, options.detailExpansion, options.cursor, options.editState]) if (source !== undefined) stops.push(watch(() => source.value, sync))
  if (options.accessState !== undefined) stops.push(watchPageOwner(controller, sync))
  if (options.sourceKey !== undefined) stops.push(watch(() => toValue(options.sourceKey!), () => { unwrap(controller.dispatch({ type: 'replace-source' })) }))
  const rawDispose = controller.dispose; const wrapped = Object.freeze({ ...controller, status: source.status, error: source.error, pagination: source.pagination, reload: source.reload, cancel: source.cancel, replaceResolver: (resolver: DataTreeGridSourceResolver<LeafCells, GroupCells>) => source.replaceResolver(resolver as SourceResolver), dispose: () => { for (const stop of stops.splice(0)) stop(); source.dispose(); rawDispose() } }) as DataTreeGridController<LeafCells, GroupCells>; aliasVueProfileController(wrapped, controller); hosts.set(wrapped, host); if (options.columnSizeState !== undefined) stops.push(watch(() => options.columnSizeState!.value, (value) => { host.synchronizeColumnSizes(value, treeGridControlledValues(options)) }, { deep: false })); if (getCurrentScope() !== undefined) onScopeDispose(wrapped.dispose); return wrapped
}

export interface DataTreeGridContextValue extends Omit<ProfileContext<DataTreeGridState, DataTreeGridEvent, SemanticDataTreeGridCommand, HostConnection>, 'connection' | 'idPrefix'> {}
const publicKey: InjectionKey<ProfileContext<DataTreeGridState, DataTreeGridEvent, SemanticDataTreeGridCommand, HostConnection>> = Symbol('SectileDataTreeGrid'); const privateKey: InjectionKey<ProfileContext<DataTreeGridState, DataTreeGridEvent, SemanticDataTreeGridCommand, HostConnection>> = Symbol('SectileDataTreeGridHost')
export function useDataTreeGridContext(): DataTreeGridContextValue { return useProfile(publicKey, 'useDataTreeGridContext') }
const parts = createTabularParts({ profile: 'data-tree-grid', prefix: 'DataTreeGrid', publicKey, privateKey, attributes: tabularGridPartAttributes('data-tree-grid'), connect: (element, controller, callbacks) => connectDataTreeGrid({ controller: controller as DataTreeGridController, root: element, idPrefix: callbacks.idPrefix, ...hosts.get(controller)?.getOptions(), ...(callbacks.onCommand === undefined ? {} : { onCommand: callbacks.onCommand as DataTreeGridCommandHandler }), ...(callbacks.liveRegion === undefined ? {} : { liveRegion: callbacks.liveRegion }), ...(callbacks.clipboard === undefined ? {} : { clipboard: callbacks.clipboard }), onSnapshotChange: callbacks.onSnapshotChange }) as unknown as HostConnection, connectionChanged: (controller, connection) => hosts.get(controller)?.connectionChanged(connection), startingColumnSizes: (controller) => hosts.get(controller)?.startingColumnSizes() })

function treeGridControlledValues(options: UseDataTreeGridOptions): DataTreeGridControlledValues { return Object.freeze({ ...controlledValues(options), ...(options.cursor === undefined ? {} : { cursor: options.cursor.value }), ...(options.editState === undefined ? {} : { edit: options.editState.value }) }) }

export interface DataTreeGridProviderProps {}
export interface DataTreeGridRootProps { readonly onCommand?: DataTreeGridCommandHandler; readonly onError?: DataTreeGridErrorHandler; /** Copy and paste of the cell range through the system clipboard, bound when the root connects; omitted, the grid binds no clipboard listener. */ readonly clipboard?: DataTreeGridClipboardOptions; /** Words for each settled load; given, the root keeps a polite live region and writes them there, and null stays silent. */ readonly announce?: DataTreeGridLoadAnnouncer; /** Words for each column move, such as "Name, column 2 of 5"; given, the root keeps the same polite live region, and null stays silent. */ readonly announceColumnMove?: DataTreeGridColumnMoveAnnouncer; /** Words for a range, page, all-matching or clear selection gesture; given, the root keeps the same polite live region, and null stays silent. */ readonly announceSelection?: DataTreeGridSelectionAnnouncer; /** Words for edits the source refused while the person was in another cell; given, the root keeps the same polite live region, and null stays silent. */ readonly announceCommitFailure?: DataTreeGridCommitFailureAnnouncer; /** Words for an edit given up because leaving its editor could not commit an invalid value; given, the root keeps the same polite live region, and null stays silent. */ readonly announceEditReverted?: DataTreeGridEditRevertAnnouncer; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface DataTreeGridRootSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> { readonly acceptedViewState: DataTreeGridAcceptedViewState<LeafCells, GroupCells>; readonly requestState: DataTreeGridRequestState; readonly query: DataTreeGridQuery; readonly rowSelection: DataTreeGridRowSelection; readonly columnState: DataTreeGridColumnState; /** The visible columns in display order: start pins, then the rest, then end pins. */ readonly columns: readonly DataTableColumnID<LeafCells, GroupCells>[]; readonly accessState: DataTreeGridAccessState; readonly expansion: readonly DataTreeGridGroupID[]; /** The leaf rows whose detail row is open. */ readonly detailExpansion: readonly DataTreeGridRowID[]; readonly cursor: DataTreeGridCursorState; readonly editState: DataTreeGridEditState; readonly rows: readonly DataTreeGridViewRow<LeafCells, GroupCells>[] }
export interface DataTreeGridRootExpose<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> {
  readonly controller: DataTreeGridController<LeafCells, GroupCells>
  refresh(): void
  /** Puts focus on the current cell, or on the root while there is none. */
  focusCurrent(): void
  /** Asks the host to reveal a projected cell, as the `request-reveal-cell` command; false when it is not projected. */
  requestRevealCell(cell: TabularCellAddress): boolean
  /** Asks the host to reveal a projected row, as the `request-reveal-row` command; false when it is not projected. */
  requestRevealRow(rowID: TabularRowID): boolean
}
export interface DataTreeGridPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean } export type DataTreeGridHeaderRowProps = DataTreeGridPartProps; export type DataTreeGridColumnHeaderProps<Column extends string = string> = DataTreeGridPartProps & (
  /** `reorderable` lets a person drag the header, or move it with Alt and the arrow, Home and End keys. */
  | { readonly column: Column; readonly header?: never; readonly reorderable?: boolean }
  | { readonly header: TabularHeaderNodeID; readonly column?: never; readonly reorderable?: never }
)
export interface DataTreeGridSortTriggerProps<Column extends string = string> extends DataTreeGridPartProps { readonly column: Column } export type DataTreeGridFilterControlProps<Column extends string = string> = DataTreeGridPartProps & TabularFilterControlConversion & ({ readonly scope: 'global'; readonly id: string; readonly predicate: string } | { readonly scope: 'column'; readonly column: Column; readonly id: string; readonly predicate: string })
export interface DataTreeGridColumnResizeHandleProps<Column extends string = string> extends DataTreeGridPartProps { readonly column: Column; /** Pixels one arrow key changes the column by; Shift changes it by four steps. */ readonly step?: number; /** Whether Enter or a double click fits the column to its content; defaults to the column's `autoSize`. */ readonly autoSize?: boolean } /** `disabled` projects `aria-disabled` and keeps Space from toggling the row; leaving a row out of ranges and bulk selection comes only from `isRowSelectable`. */
export interface DataTreeGridRowProps extends DataTreeGridPartProps { readonly rowID: DataTreeGridRowID | DataTreeGridGroupID; readonly disabled?: boolean }
export interface DataTreeGridRowDisclosureProps extends DataTreeGridPartProps { readonly rowID?: DataTreeGridGroupID; readonly disabled?: boolean } export interface DataTreeGridRowSelectionControlProps extends DataTreeGridPartProps { readonly rowID?: DataTreeGridRowID; readonly disabled?: boolean }
export interface DataTreeGridBulkSelectionControlProps extends DataTreeGridPartProps { /** `visible-rows` is the current page, or the loaded blocks of a window. */ readonly target: { readonly kind: 'all-matching' } | { readonly kind: 'visible-rows' } | { readonly kind: 'group-leaves'; readonly groupID: DataTreeGridGroupID }; readonly disabled?: boolean; readonly groupSelection?: import('@sectile/tabular').TabularGroupSelectionAggregate | null } export interface DataTreeGridCellProps<Column extends string = string> extends DataTreeGridPartProps { readonly rowID?: DataTreeGridRowID | DataTreeGridGroupID; readonly column: Column; /** Projects `aria-disabled` and keeps a click from making the cell current; arrow keys skip it only through `isCellDisabled`. */ readonly disabled?: boolean } export interface DataTreeGridEditorProps<Column extends string = string> extends DataTreeGridCellProps<Column> { readonly parseValue?: (value: string) => TabularResult<TabularWireValue>; /** Reads the value to commit from the element, in place of `parseValue`; a checkbox reads `checked` by default. */ readonly readValue?: (element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => TabularResult<TabularWireValue>; /** Whether focus in `node` still counts as inside the editor, for a popup the editor opens in a portal. */ readonly ownsFocus?: (node: Node) => boolean; /** What leaving the editor does: `commit` (default; an invalid draft is reverted), `cancel` or `keep`. */ readonly blur?: 'commit' | 'cancel' | 'keep'; /** `settle` (default) commits on Enter or a blur that commits; `change` also commits when the control reports a change. */ readonly commitOn?: 'settle' | 'change' }
/** The message that explains why an edit cannot commit; the editor's `aria-errormessage` names it. */
export interface DataTreeGridEditorErrorProps<Column extends string = string> extends DataTreeGridCellProps<Column> {}
export type DataTreeGridEditorErrorSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridPartSlotProps<LeafCells, GroupCells> & TabularEditorSlotState
export interface DataTreeGridGroupTriggerProps<Column extends string = string> extends DataTreeGridPartProps { readonly column: Column }
/** The button that opens and closes a leaf row's detail; it carries `aria-expanded` and, while open, `aria-controls`. Inside an automatic row `rowID` is the row's. */
export interface DataTreeGridDetailDisclosureProps extends DataTreeGridPartProps { readonly rowID?: DataTreeGridRowID; readonly disabled?: boolean }
/** The detail row of an open leaf row; inside the automatic body's `detail` slot `rowID` is the parent's. A detail is not a tree node and has no level. */
export interface DataTreeGridDetailRowProps extends DataTreeGridPartProps { readonly rowID?: DataTreeGridRowID }
/** The one cell of a detail row: it spans every column and is the cursor's stop on the row. Enter or F2 moves focus into its content and Escape returns. */
export interface DataTreeGridDetailCellProps extends DataTreeGridPartProps { readonly rowID?: DataTreeGridRowID }
export type DataTreeGridHeaderProps = DataTreeGridPartProps; export interface DataTreeGridBodyProps extends DataTreeGridPartProps, TabularAutomaticBodyProps {} export interface DataTreeGridPartSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> extends DataTreeGridRootSlotProps<LeafCells, GroupCells> { readonly row?: DataTreeGridViewRow<LeafCells, GroupCells>; readonly isGroup?: boolean } export type DataTreeGridProviderSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridRootSlotProps<LeafCells, GroupCells>
export interface DataTreeGridBodySlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> extends DataTreeGridRootSlotProps<LeafCells, GroupCells>, TabularGroupSlotState { readonly row: DataTreeGridViewRow<LeafCells, GroupCells>; readonly rowIndex: number; readonly isGroup: boolean }
export type DataTreeGridHeaderSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridRootSlotProps<LeafCells, GroupCells>; export type DataTreeGridHeaderRowSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridRootSlotProps<LeafCells, GroupCells>; export type DataTreeGridColumnHeaderSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridRootSlotProps<LeafCells, GroupCells>; export type DataTreeGridSortTriggerSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridRootSlotProps<LeafCells, GroupCells>; export type DataTreeGridFilterControlSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridRootSlotProps<LeafCells, GroupCells>; export type DataTreeGridColumnResizeHandleSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridRootSlotProps<LeafCells, GroupCells>; export type DataTreeGridRowSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridRootSlotProps<LeafCells, GroupCells>; export type DataTreeGridRowDisclosureSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridPartSlotProps<LeafCells, GroupCells>; export type DataTreeGridRowSelectionControlSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridPartSlotProps<LeafCells, GroupCells>; export type DataTreeGridBulkSelectionControlSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridRootSlotProps<LeafCells, GroupCells>; export type DataTreeGridCellSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridPartSlotProps<LeafCells, GroupCells> & TabularCellSlotState; export type DataTreeGridEditorSlotProps<LeafCells extends object = TabularCellRecord, GroupCells extends object = LeafCells> = DataTreeGridPartSlotProps<LeafCells, GroupCells> & TabularEditorSlotState

export interface DataTreeGridComponents<LeafCells extends object, GroupCells extends object = LeafCells> {
  readonly Provider: TabularComponent<DataTreeGridProviderProps, DataTreeGridProviderSlotProps<LeafCells, GroupCells>>
  readonly Root: TabularComponent<DataTreeGridRootProps, DataTreeGridRootSlotProps<LeafCells, GroupCells>>
  readonly Header: TabularComponent<DataTreeGridHeaderProps, DataTreeGridHeaderSlotProps<LeafCells, GroupCells>>
  readonly HeaderRow: TabularComponent<DataTreeGridHeaderRowProps, DataTreeGridHeaderRowSlotProps<LeafCells, GroupCells>>
  readonly ColumnHeader: TabularComponent<DataTreeGridColumnHeaderProps<DataTableColumnID<LeafCells, GroupCells>>, DataTreeGridColumnHeaderSlotProps<LeafCells, GroupCells>>
  readonly SortTrigger: TabularComponent<DataTreeGridSortTriggerProps<DataTableColumnID<LeafCells, GroupCells>>, DataTreeGridSortTriggerSlotProps<LeafCells, GroupCells>>
  /** The toggle that groups the rows by a column or ungroups them: a click, Enter or Space dispatches `toggle-column-group`, and `aria-pressed` reflects whether the column groups. */
  readonly GroupTrigger: TabularComponent<DataTreeGridGroupTriggerProps<DataTableColumnID<LeafCells, GroupCells>>, DataTreeGridSortTriggerSlotProps<LeafCells, GroupCells>>
  readonly FilterControl: TabularComponent<DataTreeGridFilterControlProps<DataTableColumnID<LeafCells, GroupCells>>, DataTreeGridFilterControlSlotProps<LeafCells, GroupCells>>
  readonly ColumnResizeHandle: TabularComponent<DataTreeGridColumnResizeHandleProps<DataTableColumnID<LeafCells, GroupCells>>, DataTreeGridColumnResizeHandleSlotProps<LeafCells, GroupCells>>
  readonly Body: TabularBodyComponent<DataTreeGridBodyProps, DataTreeGridRootSlotProps<LeafCells, GroupCells>, DataTreeGridBodySlotProps<LeafCells, GroupCells>>
  readonly Row: TabularComponent<DataTreeGridRowProps, DataTreeGridRowSlotProps<LeafCells, GroupCells>>
  readonly RowDisclosure: TabularComponent<DataTreeGridRowDisclosureProps, DataTreeGridRowDisclosureSlotProps<LeafCells, GroupCells>>
  readonly RowSelectionControl: TabularComponent<DataTreeGridRowSelectionControlProps, DataTreeGridRowSelectionControlSlotProps<LeafCells, GroupCells>>
  readonly BulkSelectionControl: TabularComponent<DataTreeGridBulkSelectionControlProps, DataTreeGridBulkSelectionControlSlotProps<LeafCells, GroupCells>>
  readonly DetailDisclosure: TabularComponent<DataTreeGridDetailDisclosureProps, DataTreeGridPartSlotProps<LeafCells, GroupCells>>
  readonly DetailRow: TabularComponent<DataTreeGridDetailRowProps, DataTreeGridPartSlotProps<LeafCells, GroupCells>>
  readonly DetailCell: TabularComponent<DataTreeGridDetailCellProps, DataTreeGridPartSlotProps<LeafCells, GroupCells>>
  readonly Cell: TabularComponent<DataTreeGridCellProps<DataTableColumnID<LeafCells, GroupCells>>, DataTreeGridCellSlotProps<LeafCells, GroupCells>>
  readonly Editor: TabularComponent<DataTreeGridEditorProps<DataTableColumnID<LeafCells, GroupCells>>, DataTreeGridEditorSlotProps<LeafCells, GroupCells>>
  /** Explains why the edit of its cell cannot commit or that the source changed under it; hidden while the edit has neither, and named by the editor's `aria-errormessage`. */
  readonly EditorError: TabularComponent<DataTreeGridEditorErrorProps<DataTableColumnID<LeafCells, GroupCells>>, DataTreeGridEditorErrorSlotProps<LeafCells, GroupCells>>
}

const componentSuites = new WeakMap<object, Readonly<Record<string, Component>>>()
export function createDataTreeGridComponents<LeafCells extends object, GroupCells extends object>(controller: DataTreeGridController<LeafCells, GroupCells>): DataTreeGridComponents<LeafCells, GroupCells> {
  return createTabularComponentSuite(parts, controller, componentSuites, 'DataTreeGrid', {
    Root: 'Root',
    Header: 'Header',
    HeaderRow: 'HeaderRow',
    ColumnHeader: 'ColumnHeader',
    SortTrigger: 'SortTrigger',
    GroupTrigger: 'GroupTrigger',
    FilterControl: 'FilterControl',
    ColumnResizeHandle: 'ColumnResizeHandle',
    Body: 'Body',
    Row: 'Row',
    RowDisclosure: 'Disclosure',
    DetailDisclosure: 'DetailDisclosure',
    DetailRow: 'DetailRow',
    DetailCell: 'DetailCell',
    RowSelectionControl: 'SelectionControl',
    BulkSelectionControl: 'BulkSelectionControl',
    Cell: 'Cell',
    Editor: 'Editor',
    EditorError: 'EditorError',
  }, publicKey) as unknown as DataTreeGridComponents<LeafCells, GroupCells>
}

function assertExclusive(options: object, property: string): void { const values = options as Record<string, unknown>; const fallback = `default${property[0]!.toUpperCase()}${property.slice(1)}`; if (values[property] !== undefined && values[fallback] !== undefined) throw new TypeError(`${property} and ${fallback} are mutually exclusive.`) }
function unwrap<T>(result: TabularResult<T>): T { if (!result.ok) throw new TypeError(result.error.message); return result.value }
export type { DataTreeGridCursorState, DataTreeGridEditInput, DataTreeGridEditState, DataTreeGridEvent, DataTreeGridExpansionState, DataTreeGridProjection, DataTreeGridState, DataTreeGridUpdate, SemanticDataTreeGridController }
