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
  TabularRowID,
} from '@sectile/tabular'

export interface TabularDOMColumnSizeState {
  readonly revision: number
  readonly values: Readonly<Record<TabularColumnID, number>>
}

export interface TabularDOMColumnSizeOptions {
  readonly columnSizes?: Readonly<Record<TabularColumnID, number>>
  readonly defaultColumnSizes?: Readonly<Record<TabularColumnID, number>>
  readonly onColumnSizesChange?: (state: TabularDOMColumnSizeState) => void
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

/**
 * The polite live region a connection keeps after its root. Tabular says when a load settled; the host
 * supplies the words, so a table without this option has no region and announces nothing.
 */
export interface TabularDOMLiveRegionOptions {
  /** The announcement for one settled load, or null to stay silent. */
  readonly message: (announcement: TabularDOMLoadAnnouncement) => string | null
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

export interface TabularDOMColumnResizeHandleOptions {
  readonly columnID: TabularColumnID
  readonly minSize?: number
  readonly maxSize?: number
  readonly step?: number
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
  | { readonly target: { readonly kind: 'group-leaves'; readonly groupID: TabularGroupID }; readonly disabled?: boolean
      readonly groupSelection?: () => TabularGroupSelectionAggregate | null }

export interface TabularDOMRowSelectionAnchor {
  readonly rowID: TabularRowID
  readonly projectionGeneration: number
}

export type TabularDOMRowSelectionEvent =
  | { readonly type: 'toggle-row-selection'; readonly rowID: TabularRowID }
  | { readonly type: 'set-row-selection-range'; readonly anchorRowID: TabularRowID; readonly rowID: TabularRowID; readonly selected: boolean }

export interface TabularDOMRowSelectionActivation {
  readonly event: TabularDOMRowSelectionEvent
  readonly anchor: TabularDOMRowSelectionAnchor
}
