import {
  type DataGridCommand as SemanticDataGridCommand,
  type DataGridState,
  type DataGridController as SemanticDataGridController,
  type DataGridOptions as SemanticDataGridOptions,
  type DataGridProjection,
  type DataGridEvent,
  tryCreateDataGrid as tryCreateSemanticDataGrid,
} from '@sectile/tabular/data-grid'
import type {
  GridRevealCellCommand,
  GridDOMControlledValues,
  GridDOMColumnHeaderOptions,
  GridDOMRowOptions,
  GridDOMCellOptions,
  GridDOMSortTriggerOptions,
  GridDOMFilterControlOptions,
  GridDOMSelectionControlOptions,
  GridDOMBulkSelectionControlOptions,
  GridDOMEditorErrorOptions,
  GridDOMEditorOptions,
  GridDOMConnectionOptions,
  GridDOMDetailRowOptions,
  GridDOMDetailCellOptions,
  GridDOMDetailDisclosureOptions,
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

export {
  getTabularGridRootAttributes,
  getTabularGridHeaderAttributes,
  getTabularGridColumnHeaderAttributes,
  getTabularGridRowAttributes,
  getTabularGridCellAttributes,
  getTabularGridSortTriggerAttributes,
  getTabularGridRowDisclosureAttributes,
  getTabularGridGroupTriggerAttributes,
  getTabularGridDetailRowAttributes,
  getTabularGridDetailCellAttributes,
  getTabularGridDetailDisclosureAttributes,
  getTabularGridEditorAttributes,
  type TabularGridAttributeContext,
  type TabularGridAttributes,
} from './grid/data-grid.attributes.js'

export type DataGridDOMCommand = SemanticDataGridCommand | GridRevealCellCommand

export type DataGridDOMCommandHandler = (command: DataGridDOMCommand) => void

export type DataGridSnapshotChangeHandler = (snapshot: DataGridState) => void

export type DataGridColumnSizeChangeHandler = (state: DataGridColumnSizeState) => void

export type DataGridColumnSizeState = TabularDOMColumnSizeState

export interface DataGridControlledValues extends GridDOMControlledValues {}

export type DataGridColumnHeaderOptions = GridDOMColumnHeaderOptions

export interface DataGridRowOptions extends GridDOMRowOptions {}

export interface DataGridCellOptions extends GridDOMCellOptions {}

export interface DataGridDetailRowOptions extends GridDOMDetailRowOptions {}

export interface DataGridDetailCellOptions extends GridDOMDetailCellOptions {}

export interface DataGridDetailDisclosureOptions extends GridDOMDetailDisclosureOptions {}

export interface DataGridSortTriggerOptions extends GridDOMSortTriggerOptions {}

export type DataGridFilterControlOptions = GridDOMFilterControlOptions

export interface DataGridRowSelectionControlOptions extends GridDOMSelectionControlOptions {}

export type DataGridBulkSelectionControlOptions = GridDOMBulkSelectionControlOptions

export type DataGridColumnResizeHandleOptions = TabularDOMColumnResizeHandleOptions

export type DataGridColumnReorderOptions = TabularDOMColumnReorderOptions

export type DataGridEditorElement = TabularDOMEditorElement

export type DataGridEditorValueParser = TabularDOMEditorValueParser

export interface DataGridEditorOptions extends GridDOMEditorOptions {}

export type DataGridEditorErrorOptions = GridDOMEditorErrorOptions

export interface DataGridConnectionOptions extends Omit<GridDOMConnectionOptions<SemanticDataGridController, SemanticDataGridCommand>, 'onCommand' | 'onSnapshotChange'> {
  readonly controller: SemanticDataGridController
  readonly onCommand?: DataGridDOMCommandHandler
  readonly onSnapshotChange?: DataGridSnapshotChangeHandler
}

export interface DataGridOptions extends SemanticDataGridOptions, Omit<DataGridConnectionOptions, 'controller'> {}

export interface DataGridConnection {
  readonly controller: SemanticDataGridController
  getSnapshot(): DataGridState
  getProjection(): DataGridProjection
  getColumnSizeState(): DataGridColumnSizeState
  syncControlledValues(values: DataGridControlledValues): TabularResult<DataGridState>
  synchronizeView(response: TabularViewResponse): TabularResult<DataGridState>
  requestView(): TabularResult<DataGridState>
  failRequest(requestID: number, details: TabularRequestFailure): TabularResult<DataGridState>
  abandonRequest(requestID: number, options?: TabularAbandonOptions): TabularResult<DataGridState>
  attachRequestExecutor(listener: (command: Extract<SemanticDataGridCommand, { readonly type: 'request-view' }>) => void): TabularResult<() => void>
  /** Hears value commit requests and their cancellation; the source executor attaches here to write edits. */
  attachCommitExecutor(listener: (command: TabularCommitCommand) => void): () => void
  /** Answers a commit request as saved. */
  resolveValueCommit(requestID: number): TabularResult<DataGridState>
  /** Answers a commit request as failed, for every cell or only for `cells`. */
  failValueCommit(requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }): TabularResult<DataGridState>
  handleEvent(event: DataGridEvent): boolean
  setGridAttributes(element?: HTMLElement): void
  setColumnHeaderAttributes(element: HTMLElement, options: DataGridColumnHeaderOptions): void
  setRowAttributes(element: HTMLElement, options: DataGridRowOptions): void
  setCellAttributes(element: HTMLElement, options: DataGridCellOptions): void
  registerRow(element: HTMLElement, options: DataGridRowOptions): TabularResult<() => void>
  registerCell(element: HTMLElement, options: DataGridCellOptions): TabularResult<() => void>
  setDetailRowAttributes(element: HTMLElement, options: DataGridDetailRowOptions): void
  setDetailCellAttributes(element: HTMLElement, options: DataGridDetailCellOptions): void
  /** Registers the detail row of an open row; it fails while the row's detail is not projected. */
  registerDetailRow(element: HTMLElement, options: DataGridDetailRowOptions): TabularResult<() => void>
  /** Registers the detail's one cell, the cursor's stop on the row. Enter or F2 moves focus into its content and Escape returns. */
  registerDetailCell(element: HTMLElement, options: DataGridDetailCellOptions): TabularResult<() => void>
  /** Makes an element the button that opens and closes a leaf row's detail; it carries `aria-expanded` and `aria-controls`. */
  bindDetailDisclosure(element: HTMLElement, options: DataGridDetailDisclosureOptions): () => void
  bindSortTrigger(element: HTMLElement, options: DataGridSortTriggerOptions): () => void
  bindFilterControl(element: HTMLInputElement | HTMLSelectElement, options: DataGridFilterControlOptions): () => void
  bindRowSelectionControl(element: HTMLElement, options: DataGridRowSelectionControlOptions): () => void
  bindBulkSelectionControl(element: HTMLElement, options: DataGridBulkSelectionControlOptions): () => void
  bindEditor(element: DataGridEditorElement, options: DataGridEditorOptions): () => void
  /** Commits what the editor of `cell` holds, as Enter does; false while the cell is not being edited or its value is invalid. */
  commitEditor(cell: TabularCellAddress): boolean
  /** Ends the edit of `cell` without committing; the editor gets its text back. */
  cancelEditor(cell: TabularCellAddress): boolean
  /** Makes an element the place a failed edit is explained; it shows while the edit has an error and links the editor to itself. */
  bindEditorError(element: HTMLElement, options: DataGridEditorErrorOptions): () => void
  bindColumnResizeHandle(element: HTMLElement, options: DataGridColumnResizeHandleOptions): () => void
  /** Makes a header movable with Alt and the arrow, Home and End keys and by dragging it. */
  bindColumnReorder(element: HTMLElement, options: DataGridColumnReorderOptions): () => void
  requestRevealCell(cell: TabularCellAddress, expectedProjectionGeneration?: number): boolean
  focusCurrent(): void
  /** Reapply owned attributes, or apply projection changes only when force is false. */
  refresh(force?: boolean): void
  disconnect(): void
}

export function createDataGrid(options: DataGridOptions): DataGridConnection {
  return unwrap(tryCreateDataGrid(options))
}

export function tryCreateDataGrid(options: DataGridOptions): TabularResult<DataGridConnection> {
  const host = validateColumnSizeOptions(options)
  if (!host.ok) return host
  const semantic = tryCreateSemanticDataGrid(options)
  if (!semantic.ok) return semantic
  return { ok: true, value: createDataGridConnection({ ...options, controller: semantic.value }, true) }
}

export function connectDataGrid(options: DataGridConnectionOptions): DataGridConnection {
  return createDataGridConnection(options, false)
}

function createDataGridConnection(options: DataGridConnectionOptions, ownsController: boolean): DataGridConnection {
  const base = new DOMTabularGrid<DataGridEvent, SemanticDataGridCommand, DataGridState, DataGridProjection>(
    options as GridDOMConnectionOptions<SemanticDataGridController, SemanticDataGridCommand>,
    false,
    ownsController,
  )
  return Object.freeze({
    controller: options.controller,
    getSnapshot: () => base.getSnapshot(),
    getProjection: () => base.getProjection(),
    getColumnSizeState: () => base.getColumnSizeState(),
    syncControlledValues: (values: DataGridControlledValues) => base.syncControlledValues(values),
    synchronizeView: (response: TabularViewResponse) => base.synchronizeView(response),
    requestView: () => base.requestView(),
    failRequest: (requestID: number, details: TabularRequestFailure) => base.failRequest(requestID, details),
    abandonRequest: (requestID: number, options?: TabularAbandonOptions) => base.abandonRequest(requestID, options),
    attachRequestExecutor: (listener: (command: Extract<SemanticDataGridCommand, { readonly type: 'request-view' }>) => void) => base.attachRequestExecutor(listener),
    attachCommitExecutor: (listener: (command: TabularCommitCommand) => void) => base.attachCommitExecutor(listener),
    resolveValueCommit: (requestID: number) => base.resolveValueCommit(requestID),
    failValueCommit: (requestID: number, details: { readonly error: unknown; readonly cells?: readonly TabularCellAddress[] }) => base.failValueCommit(requestID, details),
    handleEvent: (event: DataGridEvent) => base.handleEvent(event),
    setGridAttributes: (element?: HTMLElement) => base.setGridAttributes(element),
    setColumnHeaderAttributes: (element: HTMLElement, value: DataGridColumnHeaderOptions) => base.setColumnHeaderAttributes(element, value),
    setRowAttributes: (element: HTMLElement, value: DataGridRowOptions) => base.setRowAttributes(element, value),
    setCellAttributes: (element: HTMLElement, value: DataGridCellOptions) => base.setCellAttributes(element, value),
    registerRow: (element: HTMLElement, value: DataGridRowOptions) => base.registerRow(element, value),
    registerCell: (element: HTMLElement, value: DataGridCellOptions) => base.registerCell(element, value),
    setDetailRowAttributes: (element: HTMLElement, value: DataGridDetailRowOptions) => base.setDetailRowAttributes(element, value),
    setDetailCellAttributes: (element: HTMLElement, value: DataGridDetailCellOptions) => base.setDetailCellAttributes(element, value),
    registerDetailRow: (element: HTMLElement, value: DataGridDetailRowOptions) => base.registerDetailRow(element, value),
    registerDetailCell: (element: HTMLElement, value: DataGridDetailCellOptions) => base.registerDetailCell(element, value),
    bindDetailDisclosure: (element: HTMLElement, value: DataGridDetailDisclosureOptions) => base.bindDetailDisclosure(element, value),
    bindSortTrigger: (element: HTMLElement, value: DataGridSortTriggerOptions) => base.bindSortTrigger(element, value),
    bindFilterControl: (element: HTMLInputElement | HTMLSelectElement, value: DataGridFilterControlOptions) => base.bindFilterControl(element, value),
    bindRowSelectionControl: (element: HTMLElement, value: DataGridRowSelectionControlOptions) => base.bindRowSelectionControl(element, value),
    bindBulkSelectionControl: (element: HTMLElement, value: DataGridBulkSelectionControlOptions) => base.bindBulkSelectionControl(element, value),
    bindEditor: (element: DataGridEditorElement, value: DataGridEditorOptions) => base.bindEditor(element, value),
    bindEditorError: (element: HTMLElement, value: DataGridEditorErrorOptions) => base.bindEditorError(element, value),
    commitEditor: (cell: TabularCellAddress) => base.commitEditor(cell),
    cancelEditor: (cell: TabularCellAddress) => base.cancelEditor(cell),
    bindColumnResizeHandle: (element: HTMLElement, value: DataGridColumnResizeHandleOptions) => base.bindColumnResizeHandle(element, value),
    bindColumnReorder: (element: HTMLElement, value: DataGridColumnReorderOptions) => base.bindColumnReorder(element, value),
    requestRevealCell: (cell: TabularCellAddress, generation?: number) => base.requestRevealCell(cell, generation),
    focusCurrent: () => base.focusCurrent(),
    refresh: (force?: boolean) => base.refresh(force),
    disconnect: () => base.disconnect(),
  })
}

export type {
  DataGridCommand,
  DataGridController,
  DataGridCursorState,
  DataGridEditState,
  DataGridEvent,
  DataGridProjection,
  DataGridState,
  DataGridUpdate,
} from '@sectile/tabular/data-grid'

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
