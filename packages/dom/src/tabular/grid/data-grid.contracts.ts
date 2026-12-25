import type {
  DataGridEditState,
  TabularAbandonOptions,
  TabularCellAddress,
  TabularSnapshot,
  TabularProjectedRow,
  TabularRowID,
  TabularGroupID,
  TabularColumnID,
  TabularRowSelection,
  TabularSelectionRules,
  TabularSpanProjection,
  TabularResult,
  TabularViewResponse,
  TabularControlledValues,
  TabularRequestFailure,
} from '@sectile/tabular'
import type {
  TabularDOMColumnSizeOptions,
  TabularDOMElementIDOptions,
  TabularDOMHeaderReference,
  TabularDOMLiveRegionOptions,
  TabularDOMClipboardOptions,
  TabularDOMRegistrationOptions,
  TabularDOMEditorErrorOptions,
  TabularDOMEditorOptions,
  TabularDOMFilterControlOptions,
  TabularDOMSortTriggerOptions,
} from '../tabular.contracts.js'

/** The cursor on the detail row of an open row, named by that row's ID. */
export interface GridDOMDetailCursor {
  readonly kind: 'detail'
  readonly rowID: TabularRowID
}

export interface GridDOMCursorState {
  readonly current: TabularCellAddress | GridDOMDetailCursor | null
  /** The column vertical moves keep while the cursor passes through merged cells, or null. */
  readonly preferredColumnID: TabularColumnID | null
}

/**
 * The edit session: where it is, what it began from, what the editor holds, why it cannot commit and what the
 * source holds if that changed meanwhile. Tabular owns the transitions.
 */
export type GridDOMEditState = DataGridEditState

/** The cell range with its bounds as positions in the projected rows and the visible columns, both ends included. */
export interface GridDOMCellRangeProjection {
  readonly anchor: TabularCellAddress
  readonly focus: TabularCellAddress
  readonly firstRowIndex: number
  readonly lastRowIndex: number
  readonly firstColumnIndex: number
  readonly lastColumnIndex: number
  contains(cell: TabularCellAddress): boolean
}

export interface GridDOMState {
  readonly revision: number
  readonly tabular: TabularSnapshot
  readonly cursor: GridDOMCursorState
  readonly edit: GridDOMEditState
}

export interface GridDOMRow {
  /** A row, or one gap for each unloaded range of a window; a gap has no cells. */
  readonly row: TabularProjectedRow
  /** A detail and a gap carry a key that identifies the entry only; neither is a row ID. */
  readonly rowID: TabularRowID | TabularGroupID
  readonly parentRowID: TabularGroupID | null
  readonly depth: number
  readonly cells: readonly TabularCellAddress[]
}

export interface GridDOMProjection {
  readonly generation: number
  readonly rows: readonly GridDOMRow[]
  /** Absolute position of the first projected row, which `aria-rowindex` builds on. */
  readonly rowOffset: number
  readonly columns: {
    readonly start: readonly TabularColumnID[]
    readonly center: readonly TabularColumnID[]
    readonly end: readonly TabularColumnID[]
  }
  /** The merged body cells of the loaded rows; `count` is 0 when no column declares a span. */
  readonly spans: TabularSpanProjection
  /** `visual` draws a merge and keeps every cell in the accessibility tree; `merged` also states it with ARIA. */
  readonly spanSemantics: 'visual' | 'merged'
  readonly cursor: GridDOMCursorState
  readonly edit: GridDOMEditState
  /** Whether Shift with an arrow extends a cell range. */
  readonly cellSelection: boolean
  /** The cell range with its resolved bounds, or null. */
  readonly cellRange: GridDOMCellRangeProjection | null
  /** Whether a paste may write the cell. */
  canEditCell(cell: TabularCellAddress): boolean
  /** Whether `focus-cell` takes the cell: Tabular's `isCellDisabled` does not disable it or the cell that covers it. It judges the cell alone, not whether an open edit would settle. */
  canFocusCell(cell: TabularCellAddress): boolean
  readonly rowSelection: TabularRowSelection
  /** How many rows can be selected and which can. */
  readonly selection: TabularSelectionRules
  readonly expansion: { readonly expandedRowIDs: readonly TabularGroupID[] }
  /** The leaf rows whose detail is open, loaded or not. */
  readonly detailExpansion: readonly TabularRowID[]
  /** How many of `rows` are details; `aria-rowcount` adds them to the total. */
  readonly detailRowCount: number
}

export interface GridDOMController<Event, Command, State extends GridDOMState, Projection extends GridDOMProjection> {
  getSnapshot(): State
  getProjection(): Projection
  dispatch(event: Event, expectedRevision?: number): TabularResult<{ readonly snapshot: State; readonly commands: readonly Command[] }>
  synchronizeView(response: TabularViewResponse): TabularResult<State>
  syncControlledValues(values: TabularControlledValues): TabularResult<State>
  requestView(): TabularResult<State>
  failRequest(requestID: number, details: TabularRequestFailure): TabularResult<State>
  abandonRequest(requestID: number, options?: TabularAbandonOptions): TabularResult<State>
  subscribeCommands(listener: (command: Command) => void): () => void
  attachRequestExecutor(listener: (command: Extract<Command, { readonly type: 'request-view' }>) => void): TabularResult<() => void>
  dispose(): void
}

export type GridRevealCellCommand = {
  readonly type: 'request-reveal-cell'
  readonly cell: TabularCellAddress
  readonly expectedProjectionGeneration: number
}

export type GridRevealRowCommand = {
  readonly type: 'request-reveal-row'
  readonly rowID: TabularRowID
  readonly expectedProjectionGeneration: number
}

export interface GridDOMConnectionOptions<Controller, Command> extends TabularDOMColumnSizeOptions, TabularDOMElementIDOptions {
  readonly controller: Controller
  readonly root: HTMLElement
  readonly onCommand?: (command: Command | GridRevealCellCommand | GridRevealRowCommand) => void
  readonly onSnapshotChange?: (snapshot: GridDOMState) => void
  /** Keep a polite live region that reads out settled loads; omitted, the grid announces nothing. */
  readonly liveRegion?: TabularDOMLiveRegionOptions
  /** Copy and paste of the cell range through the system clipboard; omitted, the grid binds no clipboard listener. */
  readonly clipboard?: TabularDOMClipboardOptions
}

export interface GridDOMControlledValues extends TabularControlledValues {
  readonly columnSizes?: Readonly<Record<TabularColumnID, number>>
}

export type GridDOMColumnHeaderOptions = TabularDOMHeaderReference

/** A column header reference with the table's element id prefix, for server rendering. */
export type GridDOMColumnHeaderAttributeOptions = GridDOMColumnHeaderOptions & TabularDOMElementIDOptions

export interface GridDOMRowOptions extends TabularDOMRegistrationOptions { readonly rowID: TabularRowID | TabularGroupID; readonly disabled?: boolean }

export interface GridDOMCellOptions extends TabularDOMRegistrationOptions {
  readonly cell: TabularCellAddress
  readonly disabled?: boolean
  /**
   * The id of the element the host renders to describe this cell's failure. While the cell shows an
   * error, `aria-describedby` points at it; without this option the cell never writes
   * `aria-describedby`.
   */
  readonly errorDescriptionID?: string
}

export type GridDOMSortTriggerOptions = TabularDOMSortTriggerOptions

/** The control that groups the rows by one column, or ungroups them. */
export interface GridDOMGroupTriggerOptions { readonly columnID: TabularColumnID }

export type GridDOMFilterControlOptions = TabularDOMFilterControlOptions

export interface GridDOMSelectionControlOptions { readonly rowID: TabularRowID; readonly disabled?: boolean }

export type { BulkSelectionBindingOptions as GridDOMBulkSelectionControlOptions } from '../tabular.contracts.js'

export interface GridDOMDisclosureOptions { readonly rowID: TabularGroupID; readonly disabled?: boolean }

/** The detail row of an open leaf row, named by the leaf row's ID. */
export interface GridDOMDetailRowOptions extends TabularDOMRegistrationOptions { readonly rowID: TabularRowID }

/** The one cell of a detail row: it spans every column and is the cursor's stop on the row. */
export interface GridDOMDetailCellOptions extends TabularDOMRegistrationOptions { readonly rowID: TabularRowID }

/** The control that opens and closes the detail of the leaf row `rowID`. */
export interface GridDOMDetailDisclosureOptions { readonly rowID: TabularRowID; readonly disabled?: boolean }

export interface GridDOMEditorOptions extends TabularDOMEditorOptions {}

/** The element that says why the edit of `cell` cannot commit; the grid shows it while the edit has an error. */
export type GridDOMEditorErrorOptions = TabularDOMEditorErrorOptions
