import type {
  TabularBulkSelectionState,
  TabularCommand,
  TabularGroupID,
  TabularGroupSelectionAggregate,
  TabularColumnID,
  TabularQueryValue,
  TabularResult,
  TabularWireValue,
  TabularCellAddress,
  TabularHeaderNodeID,
  TabularHeaderLayout,
} from '@sectile/tabular'

/** What a source is asked to write: one request, with the changes the person made and the value each began from. */
export type TabularValueCommitRequest = Extract<TabularCommand, { readonly type: 'request-value-commit' }>

/**
 * Writes the changes of one request to the source. Returning, or resolving, saves every cell; rejecting
 * fails the request. A rejection that carries `cells`, a list of cell addresses, fails only those cells and
 * saves the others. The signal aborts when the request is replaced by a source change, times out or the
 * connection is disposed.
 */
export type TabularValueCommitHandler = (request: TabularValueCommitRequest, context: { readonly signal: AbortSignal }) => void | Promise<void>

/** What the commit executor listens to: a request to write, and the cancellation of requests a source change made stale. */
export type TabularCommitCommand =
  | TabularValueCommitRequest
  | Extract<TabularCommand, { readonly type: 'cancel-value-commits' }>

export interface TabularDOMColumnSizeState {
  readonly revision: number
  readonly values: Readonly<Record<TabularColumnID, number>>
}

export interface TabularDOMColumnSizeOptions {
  readonly columnSizes?: Readonly<Record<TabularColumnID, number>>
  readonly defaultColumnSizes?: Readonly<Record<TabularColumnID, number>>
  readonly onColumnSizesChange?: (state: TabularDOMColumnSizeState) => void
  /**
   * The element the columns fill and whose scrolling reveals the pinned edges. Defaults to the nearest
   * ancestor of the root that scrolls inline, or the root's parent when none does.
   */
  readonly viewport?: HTMLElement
}

/** What a column move reports to the live region: the column's label and its new place among the visible columns. */
export interface TabularDOMColumnMoveAnnouncement {
  readonly columnID: TabularColumnID
  readonly label: string
  /** One-based position among the visible columns. */
  readonly position: number
  readonly count: number
}

/**
 * Prefix for the element ids a table writes, such as header ids. Give each
 * table on a page its own prefix, and pass the same one to the connection and
 * to the server-rendering attribute projections.
 */
export interface TabularDOMElementIDOptions {
  readonly idPrefix?: string
}

/** What Tabular reports when a request settles in a status or count the previous settlement did not report. */
export type TabularDOMLoadAnnouncement = Extract<TabularCommand, { readonly type: 'announce-load' }>

/** What Tabular reports when one gesture changes many rows: the kind of change and the rows it covered. */
export type TabularDOMSelectionAnnouncement = Extract<TabularCommand, { readonly type: 'announce-selection' }>

/**
 * The polite live region a connection keeps after its root. Tabular says when a load settled; the host
 * supplies the words, so a table without this option has no region and announces nothing.
 */
export interface TabularDOMLiveRegionOptions {
  /** The announcement for one settled load, or null to stay silent. */
  readonly message: (announcement: TabularDOMLoadAnnouncement) => string | null
  /** The announcement for one column move, or null to stay silent. */
  readonly columnMoved?: (announcement: TabularDOMColumnMoveAnnouncement) => string | null
  /** The announcement for a range, page, all-matching or clear selection gesture, or null to stay silent. */
  readonly selectionChanged?: (announcement: TabularDOMSelectionAnnouncement) => string | null
  /** The announcement for a commit that failed while the person was elsewhere, or null to stay silent. */
  readonly commitFailed?: (announcement: TabularDOMCommitFailureAnnouncement) => string | null
  /** The announcement for an edit reverted because its draft was invalid on blur, or null to stay silent. */
  readonly editReverted?: (announcement: TabularDOMEditRevertAnnouncement) => string | null
  /** Milliseconds a message waits for a later one before it is written. Defaults to 500. */
  readonly throttleMs?: number
}

export interface TabularDOMRegistrationOptions {
  readonly expectedProjectionGeneration?: number
}

export interface TabularDOMSortTriggerOptions {
  readonly columnID: TabularColumnID
}

interface TabularDOMFilterControlBase {
  readonly id: string
  readonly predicate: string
  /** Text to filter value; null removes the filter. Defaults to the text itself, empty removing it. */
  readonly parse?: (text: string) => TabularQueryValue | null
  /** Filter value to control text. Defaults to a string value itself or a search value's `text`, otherwise empty. */
  readonly format?: (value: TabularQueryValue) => string
  /** Milliseconds between the last input event and the update; defaults to 250 for inputs and 0 for selects. */
  readonly debounce?: number
}

export type TabularDOMFilterControlOptions = TabularDOMFilterControlBase & (
  | { readonly scope: 'global'; readonly columnID?: never }
  | { readonly scope: 'column'; readonly columnID: TabularColumnID }
)

/**
 * A separator that resizes one column. The column's own `minSize` and `maxSize` bound it, so the handle
 * declares none.
 */
export interface TabularDOMColumnResizeHandleOptions {
  readonly columnID: TabularColumnID
  /** Pixels one arrow key changes the column by; Shift changes it by four steps. Defaults to 8. */
  readonly step?: number
  /** Whether Enter or a double click fits the column to its content. Defaults to the column's `autoSize`. */
  readonly autoSize?: boolean
}

/** A column header that a person can drag, or move with Alt and the arrow, Home and End keys. */
export interface TabularDOMColumnReorderOptions {
  readonly columnID: TabularColumnID
  /** The name a move announces. Defaults to the header's text. */
  readonly label?: string
}

export type TabularDOMEditorElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

export type TabularDOMEditorValueParser = (value: string) => TabularResult<TabularWireValue>

/** What happens to an edit when focus leaves its editor for something outside the editor: commit it, cancel it or leave it open. */
export type TabularDOMEditorBlur = 'commit' | 'cancel' | 'keep'

/**
 * When an editor commits on its own: `settle` on Enter, a blur that commits, or another cell taking focus; `change`
 * also when the control reports a change, as a select or a checkbox does.
 */
export type TabularDOMEditorCommitOn = 'settle' | 'change'

/** What Tabular reports when a commit failed and the person is not at the cell: the cell and how many cells failed with it. */
export type TabularDOMCommitFailureAnnouncement = Extract<TabularCommand, { readonly type: 'announce-commit-failure' }>

/** An edit the editor gave up because its draft was invalid, on a blur that would have committed. */
export interface TabularDOMEditRevertAnnouncement {
  readonly cell: TabularCellAddress
}

export interface TabularDOMEditorOptions {
  readonly cell: TabularCellAddress
  /** Turns the text of the editor into the value to commit; a failure keeps the edit open and shows as its error. */
  readonly parseValue?: TabularDOMEditorValueParser
  /**
   * Reads the value to commit from the element, in place of `parseValue`. The default reads `checked` for a
   * checkbox and `parseValue` of the element's value for anything else.
   */
  readonly readValue?: (element: TabularDOMEditorElement) => TabularResult<TabularWireValue>
  /**
   * Whether focus inside `node` still counts as inside the editor, for a popup the editor opens in a portal.
   * Focus moving to such a node is not a blur.
   */
  readonly ownsFocus?: (node: Node) => boolean
  /** What leaving the editor does. Defaults to `commit`; an invalid draft is reverted instead and the revert is announced. */
  readonly blur?: TabularDOMEditorBlur
  /** Defaults to `settle` for a text control and `change` for a select and a checkbox. */
  readonly commitOn?: TabularDOMEditorCommitOn
  readonly disabled?: boolean
  readonly readOnly?: boolean
  /** Optional override; omission preserves the authored native accessible name. */
  readonly label?: string
}

/** The element that says why an edit cannot commit; the connection shows it while the edit has an error and links the editor to it. */
export interface TabularDOMEditorErrorOptions {
  readonly cell: TabularCellAddress
}

export type TabularHeaderMetrics = TabularHeaderLayout

export type TabularDOMHeaderReference =
  | { readonly columnID: TabularColumnID; readonly headerNodeID?: never }
  | { readonly headerNodeID: TabularHeaderNodeID; readonly columnID?: never }

export interface ResolvedTabularHeaderReference {
  readonly headerNodeID: TabularHeaderNodeID
  readonly metric: TabularHeaderMetrics | undefined
}

/** What a copy put on the clipboard: the rows and columns it covered. `complete` is false when a gap in a window left rows out. */
export interface TabularDOMCopyResult {
  readonly rows: number
  readonly columns: number
  readonly complete: boolean
}

/** What a paste asked the table to write: the cells in its one commit request, and the cells it left out. */
export interface TabularDOMPasteResult {
  /** Cells in the `commit-values` request. */
  readonly changed: number
  /** Pasted cells that fell on a cell the grid cannot write. */
  readonly skipped: number
  /** Pasted cells beyond the last row or column. */
  readonly clipped: number
}

/** A copy or a paste that did not happen: the clipboard refused, the text was too large, or the commit was refused. */
export interface TabularDOMClipboardFailure {
  readonly phase: 'copy' | 'paste'
  /** The Tabular error for a refused paste, or what the clipboard API threw. */
  readonly error: unknown
}

/**
 * Copy and paste of a grid's cell range through the system clipboard. Copy serializes tab-separated text and an HTML
 * table; paste reads text from the paste event, never from `navigator.clipboard.read`, and writes the cells with
 * one `commit-values` request. The grid keeps no timer and removes its document listeners when it disconnects.
 */
export interface TabularDOMClipboardOptions {
  /** Binds Ctrl/Cmd+C and the document `copy` event. Defaults to true. */
  readonly copy?: boolean
  /** Binds the document `paste` event. Defaults to true. */
  readonly paste?: boolean
  /** The most cells a paste reads; a larger text fails with `range-cell-ceiling-exceeded`. Defaults to 1,000,000. */
  readonly maxPasteCells?: number
  readonly onCopy?: (result: TabularDOMCopyResult) => void
  readonly onPaste?: (result: TabularDOMPasteResult) => void
  readonly onError?: (failure: TabularDOMClipboardFailure) => void
}

export type TabularDOMBulkSelectionState = TabularBulkSelectionState

export type BulkSelectionBindingOptions =
  | { readonly target: { readonly kind: 'all-matching' }; readonly disabled?: boolean }
  /** The rows of the current page, or the loaded window; the control stays disabled unless the selection mode is `multiple`. */
  | { readonly target: { readonly kind: 'visible-rows' }; readonly disabled?: boolean }
  | { readonly target: { readonly kind: 'group-leaves'; readonly groupID: TabularGroupID }; readonly disabled?: boolean
      readonly groupSelection?: () => TabularGroupSelectionAggregate | null }
