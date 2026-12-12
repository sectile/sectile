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

export interface TabularDOMEditorOptions {
  readonly cell: TabularCellAddress
  readonly parseValue?: TabularDOMEditorValueParser
  readonly commitOnBlur?: boolean
  readonly commitOnChange?: boolean
  readonly disabled?: boolean
  readonly readOnly?: boolean
  /** Optional override; omission preserves the authored native accessible name. */
  readonly label?: string
}

export type TabularHeaderMetrics = TabularHeaderLayout

export type TabularDOMHeaderReference =
  | { readonly columnID: TabularColumnID; readonly headerNodeID?: never }
  | { readonly headerNodeID: TabularHeaderNodeID; readonly columnID?: never }

export interface ResolvedTabularHeaderReference {
  readonly headerNodeID: TabularHeaderNodeID
  readonly metric: TabularHeaderMetrics | undefined
}

export type TabularDOMBulkSelectionState = TabularBulkSelectionState

export type BulkSelectionBindingOptions =
  | { readonly target: { readonly kind: 'all-matching' }; readonly disabled?: boolean }
  /** The rows of the current page, or the loaded window; the control stays disabled unless the selection mode is `multiple`. */
  | { readonly target: { readonly kind: 'visible-rows' }; readonly disabled?: boolean }
  | { readonly target: { readonly kind: 'group-leaves'; readonly groupID: TabularGroupID }; readonly disabled?: boolean
      readonly groupSelection?: () => TabularGroupSelectionAggregate | null }
