import {
  type DataTreeGridCommand as SemanticDataTreeGridCommand,
  type DataTreeGridState,
  type DataTreeGridController as SemanticDataTreeGridController,
  type DataTreeGridOptions as SemanticDataTreeGridOptions,
  type DataTreeGridProjection,
  type DataTreeGridEvent,
  tryCreateDataTreeGrid as tryCreateSemanticDataTreeGrid,
} from '@sectile/tabular/data-tree-grid'
import type {
  GridRevealCellCommand,
  GridRevealRowCommand,
  GridDOMControlledValues,
  GridDOMColumnHeaderOptions,
  GridDOMRowOptions,
  GridDOMCellOptions,
  GridDOMSortTriggerOptions,
  GridDOMFilterControlOptions,
  GridDOMSelectionControlOptions,
  GridDOMBulkSelectionControlOptions,
  GridDOMDisclosureOptions,
  GridDOMGroupTriggerOptions,
  GridDOMDetailRowOptions,
  GridDOMDetailCellOptions,
  GridDOMDetailDisclosureOptions,
  GridDOMEditorErrorOptions,
  GridDOMEditorOptions,
  GridDOMConnectionOptions,
} from './grid/data-grid.contracts.js'
import type { TabularCommitCommand } from './tabular.contracts.js'
import type {
  TabularDOMColumnSizeState,
  TabularDOMColumnResizeHandleOptions,
  TabularDOMColumnReorderOptions,
  TabularDOMEditorElement,
  TabularDOMEditorValueParser,
} from './tabular.contracts.js'
import type {
  TabularAbandonOptions,
  TabularRequestFailure,
  TabularResult,
  TabularViewResponse,
  TabularCellAddress,
  TabularRowID,
} from '@sectile/tabular'
import {
  unwrap,
} from '@sectile/core/result'
import {
  validateColumnSizeOptions,
} from './bindings/columns.js'
import {
  DOMTabularGrid,
} from './grid/data-grid.connection.js'

export type DataTreeGridDOMCommand = SemanticDataTreeGridCommand | GridRevealCellCommand | GridRevealRowCommand

export type DataTreeGridDOMCommandHandler = (command: DataTreeGridDOMCommand) => void

export type DataTreeGridSnapshotChangeHandler = (snapshot: DataTreeGridState) => void

export type DataTreeGridColumnSizeChangeHandler = (state: DataTreeGridColumnSizeState) => void

export type DataTreeGridColumnSizeState = TabularDOMColumnSizeState

export interface DataTreeGridControlledValues extends GridDOMControlledValues {}

export type DataTreeGridColumnHeaderOptions = GridDOMColumnHeaderOptions

export interface DataTreeGridRowOptions extends GridDOMRowOptions {}

export interface DataTreeGridTreeRowOptions extends GridDOMRowOptions {}

export interface DataTreeGridCellOptions extends GridDOMCellOptions {}

export interface DataTreeGridDetailRowOptions extends GridDOMDetailRowOptions {}

export interface DataTreeGridDetailCellOptions extends GridDOMDetailCellOptions {}

export interface DataTreeGridDetailDisclosureOptions extends GridDOMDetailDisclosureOptions {}

export interface DataTreeGridSortTriggerOptions extends GridDOMSortTriggerOptions {}

export type DataTreeGridFilterControlOptions = GridDOMFilterControlOptions

export interface DataTreeGridRowSelectionControlOptions extends GridDOMSelectionControlOptions {}

export type DataTreeGridBulkSelectionControlOptions = GridDOMBulkSelectionControlOptions

export interface DataTreeGridRowDisclosureOptions extends GridDOMDisclosureOptions {}

export interface DataTreeGridGroupTriggerOptions extends GridDOMGroupTriggerOptions {}

export type DataTreeGridColumnResizeHandleOptions = TabularDOMColumnResizeHandleOptions

export type DataTreeGridColumnReorderOptions = TabularDOMColumnReorderOptions

export type DataTreeGridEditorElement = TabularDOMEditorElement

export type DataTreeGridEditorValueParser = TabularDOMEditorValueParser

export interface DataTreeGridEditorOptions extends GridDOMEditorOptions {}

export type DataTreeGridEditorErrorOptions = GridDOMEditorErrorOptions

export interface DataTreeGridConnectionOptions extends Omit<GridDOMConnectionOptions<SemanticDataTreeGridController, SemanticDataTreeGridCommand>, 'onCommand' | 'onSnapshotChange'> {
  readonly controller: SemanticDataTreeGridController
  readonly onCommand?: DataTreeGridDOMCommandHandler
  readonly onSnapshotChange?: DataTreeGridSnapshotChangeHandler
}

export interface DataTreeGridOptions extends SemanticDataTreeGridOptions, Omit<DataTreeGridConnectionOptions, 'controller'> {}

export interface DataTreeGridConnection {
  readonly controller: SemanticDataTreeGridController
  getSnapshot(): DataTreeGridState
  getProjection(): DataTreeGridProjection
  getColumnSizeState(): DataTreeGridColumnSizeState
  syncControlledValues(values: DataTreeGridControlledValues): TabularResult<DataTreeGridState>
  synchronizeView(response: TabularViewResponse): TabularResult<DataTreeGridState>
  requestView(): TabularResult<DataTreeGridState>
  failRequest(requestID: number, details: TabularRequestFailure): TabularResult<DataTreeGridState>
  abandonRequest(requestID: number, options?: TabularAbandonOptions): TabularResult<DataTreeGridState>
  attachRequestExecutor(listener: (command: Extract<SemanticDataTreeGridCommand, { readonly type: 'request-view' }>) => void): TabularResult<() => void>
  /** Hears value commit requests and their cancellation; the source executor attaches here to write edits. */
  attachCommitExecutor(listener: (command: TabularCommitCommand) => void): () => void
  /** Answers a commit request as saved. */
  resolveValueCommit(requestID: number): TabularResult<DataTreeGridState>
  /** Answers a commit request as failed, for every cell or only for `cells`. */
  failValueCommit(requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }): TabularResult<DataTreeGridState>
  handleEvent(event: DataTreeGridEvent): boolean
  setGridAttributes(element?: HTMLElement): void
  setColumnHeaderAttributes(element: HTMLElement, options: DataTreeGridColumnHeaderOptions): void
  setRowAttributes(element: HTMLElement, options: DataTreeGridRowOptions): void
  setTreeRowAttributes(element: HTMLElement, options: DataTreeGridTreeRowOptions): void
  setCellAttributes(element: HTMLElement, options: DataTreeGridCellOptions): void
  registerRow(element: HTMLElement, options: DataTreeGridRowOptions): TabularResult<() => void>
  registerCell(element: HTMLElement, options: DataTreeGridCellOptions): TabularResult<() => void>
  setDetailRowAttributes(element: HTMLElement, options: DataTreeGridDetailRowOptions): void
  setDetailCellAttributes(element: HTMLElement, options: DataTreeGridDetailCellOptions): void
  /** Registers the detail row of an open leaf row; it fails while the row's detail is not projected. */
  registerDetailRow(element: HTMLElement, options: DataTreeGridDetailRowOptions): TabularResult<() => void>
  /** Registers the detail's one cell, the cursor's stop on the row. Enter or F2 moves focus into its content and Escape returns. */
  registerDetailCell(element: HTMLElement, options: DataTreeGridDetailCellOptions): TabularResult<() => void>
  /** Makes an element the button that opens and closes a leaf row's detail; it carries `aria-expanded` and `aria-controls`. */
  bindDetailDisclosure(element: HTMLElement, options: DataTreeGridDetailDisclosureOptions): () => void
  bindSortTrigger(element: HTMLElement, options: DataTreeGridSortTriggerOptions): () => void
  bindFilterControl(element: HTMLInputElement | HTMLSelectElement, options: DataTreeGridFilterControlOptions): () => void
  bindRowSelectionControl(element: HTMLElement, options: DataTreeGridRowSelectionControlOptions): () => void
  bindBulkSelectionControl(element: HTMLElement, options: DataTreeGridBulkSelectionControlOptions): () => void
  bindRowDisclosure(element: HTMLElement, options: DataTreeGridRowDisclosureOptions): () => void
  /** Makes an element the toggle that groups the rows by a column or ungroups them; it reflects `aria-pressed`. */
  bindGroupTrigger(element: HTMLElement, options: DataTreeGridGroupTriggerOptions): () => void
  bindEditor(element: DataTreeGridEditorElement, options: DataTreeGridEditorOptions): () => void
  /** Commits what the editor of `cell` holds, as Enter does; false while the cell is not being edited or its value is invalid. */
  commitEditor(cell: TabularCellAddress): boolean
  /** Ends the edit of `cell` without committing; the editor gets its text back. */
  cancelEditor(cell: TabularCellAddress): boolean
  /** Makes an element the place a failed edit is explained; it shows while the edit has an error and links the editor to itself. */
  bindEditorError(element: HTMLElement, options: DataTreeGridEditorErrorOptions): () => void
  bindColumnResizeHandle(element: HTMLElement, options: DataTreeGridColumnResizeHandleOptions): () => void
  /** Makes a header movable with Alt and the arrow, Home and End keys and by dragging it. */
  bindColumnReorder(element: HTMLElement, options: DataTreeGridColumnReorderOptions): () => void
  requestRevealCell(cell: TabularCellAddress, expectedProjectionGeneration?: number): boolean
  requestRevealRow(rowID: TabularRowID, expectedProjectionGeneration?: number): boolean
  focusCurrent(): void
  /** Reapply owned attributes, or apply projection changes only when force is false. */
  refresh(force?: boolean): void
  disconnect(): void
}

export function createDataTreeGrid(options: DataTreeGridOptions): DataTreeGridConnection {
  return unwrap(tryCreateDataTreeGrid(options))
}

export function tryCreateDataTreeGrid(options: DataTreeGridOptions): TabularResult<DataTreeGridConnection> {
  const host = validateColumnSizeOptions(options)
  if (!host.ok) return host
  const semantic = tryCreateSemanticDataTreeGrid(options)
  if (!semantic.ok) return semantic
  return { ok: true, value: createDataTreeGridConnection({ ...options, controller: semantic.value }, true) }
}

export function connectDataTreeGrid(options: DataTreeGridConnectionOptions): DataTreeGridConnection {
  return createDataTreeGridConnection(options, false)
}

function createDataTreeGridConnection(options: DataTreeGridConnectionOptions, ownsController: boolean): DataTreeGridConnection {
  const base = new DOMTabularGrid<DataTreeGridEvent, SemanticDataTreeGridCommand, DataTreeGridState, DataTreeGridProjection>(
    options as GridDOMConnectionOptions<SemanticDataTreeGridController, SemanticDataTreeGridCommand>,
    true,
    ownsController,
  )
  return Object.freeze({
    controller: options.controller,
    getSnapshot: () => base.getSnapshot(),
    getProjection: () => base.getProjection(),
    getColumnSizeState: () => base.getColumnSizeState(),
    syncControlledValues: (values: DataTreeGridControlledValues) => base.syncControlledValues(values),
    synchronizeView: (response: TabularViewResponse) => base.synchronizeView(response),
    requestView: () => base.requestView(),
    failRequest: (requestID: number, details: TabularRequestFailure) => base.failRequest(requestID, details),
    abandonRequest: (requestID: number, options?: TabularAbandonOptions) => base.abandonRequest(requestID, options),
    attachRequestExecutor: (listener: (command: Extract<SemanticDataTreeGridCommand, { readonly type: 'request-view' }>) => void) => base.attachRequestExecutor(listener),
    attachCommitExecutor: (listener: (command: TabularCommitCommand) => void) => base.attachCommitExecutor(listener),
    resolveValueCommit: (requestID: number) => base.resolveValueCommit(requestID),
    failValueCommit: (requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }) => base.failValueCommit(requestID, details),
    handleEvent: (event: DataTreeGridEvent) => base.handleEvent(event),
    setGridAttributes: (element?: HTMLElement) => base.setGridAttributes(element),
    setColumnHeaderAttributes: (element: HTMLElement, value: DataTreeGridColumnHeaderOptions) => base.setColumnHeaderAttributes(element, value),
    setRowAttributes: (element: HTMLElement, value: DataTreeGridRowOptions) => base.setRowAttributes(element, value),
    setTreeRowAttributes: (element: HTMLElement, value: DataTreeGridTreeRowOptions) => base.setRowAttributes(element, value),
    setCellAttributes: (element: HTMLElement, value: DataTreeGridCellOptions) => base.setCellAttributes(element, value),
    registerRow: (element: HTMLElement, value: DataTreeGridRowOptions) => base.registerRow(element, value),
    registerCell: (element: HTMLElement, value: DataTreeGridCellOptions) => base.registerCell(element, value),
    setDetailRowAttributes: (element: HTMLElement, value: DataTreeGridDetailRowOptions) => base.setDetailRowAttributes(element, value),
    setDetailCellAttributes: (element: HTMLElement, value: DataTreeGridDetailCellOptions) => base.setDetailCellAttributes(element, value),
    registerDetailRow: (element: HTMLElement, value: DataTreeGridDetailRowOptions) => base.registerDetailRow(element, value),
    registerDetailCell: (element: HTMLElement, value: DataTreeGridDetailCellOptions) => base.registerDetailCell(element, value),
    bindDetailDisclosure: (element: HTMLElement, value: DataTreeGridDetailDisclosureOptions) => base.bindDetailDisclosure(element, value),
    bindSortTrigger: (element: HTMLElement, value: DataTreeGridSortTriggerOptions) => base.bindSortTrigger(element, value),
    bindFilterControl: (element: HTMLInputElement | HTMLSelectElement, value: DataTreeGridFilterControlOptions) => base.bindFilterControl(element, value),
    bindRowSelectionControl: (element: HTMLElement, value: DataTreeGridRowSelectionControlOptions) => base.bindRowSelectionControl(element, value),
    bindBulkSelectionControl: (element: HTMLElement, value: DataTreeGridBulkSelectionControlOptions) => base.bindBulkSelectionControl(element, value),
    bindRowDisclosure: (element: HTMLElement, value: DataTreeGridRowDisclosureOptions) => base.bindRowDisclosure(element, value),
    bindGroupTrigger: (element: HTMLElement, value: DataTreeGridGroupTriggerOptions) => base.bindGroupTrigger(element, value),
    bindEditor: (element: DataTreeGridEditorElement, value: DataTreeGridEditorOptions) => base.bindEditor(element, value),
    bindEditorError: (element: HTMLElement, value: DataTreeGridEditorErrorOptions) => base.bindEditorError(element, value),
    commitEditor: (cell: TabularCellAddress) => base.commitEditor(cell),
    cancelEditor: (cell: TabularCellAddress) => base.cancelEditor(cell),
    bindColumnResizeHandle: (element: HTMLElement, value: DataTreeGridColumnResizeHandleOptions) => base.bindColumnResizeHandle(element, value),
    bindColumnReorder: (element: HTMLElement, value: DataTreeGridColumnReorderOptions) => base.bindColumnReorder(element, value),
    requestRevealCell: (cell: TabularCellAddress, generation?: number) => base.requestRevealCell(cell, generation),
    requestRevealRow: (rowID: TabularRowID, generation?: number) => base.requestRevealRow(rowID, generation),
    focusCurrent: () => base.focusCurrent(),
    refresh: (force?: boolean) => base.refresh(force),
    disconnect: () => base.disconnect(),
  })
}

export type {
  DataTreeGridCommand,
  DataTreeGridController,
  DataTreeGridCursorState,
  DataTreeGridEditState,
  DataTreeGridEvent,
  DataTreeGridExpansionState,
  DataTreeGridProjection,
  DataTreeGridRow,
  DataTreeGridState,
  DataTreeGridUpdate,
} from '@sectile/tabular/data-tree-grid'

export type {
  TabularCellAddress,
  TabularColumnDefinition,
  TabularColumnID,
  TabularError,
  TabularHeaderNode,
  TabularQuery,
  TabularRow,
  TabularRowSelection,
  TabularViewResponse,
} from '@sectile/tabular'
