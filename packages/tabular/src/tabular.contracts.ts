import type { CollectionWindowDirection, CollectionWindowState } from '@sectile/core/collection-window'
import type { PageTrail } from '@sectile/core/page-source'
import type { PaginationState } from '@sectile/core/pagination'
import type { ErrorClass, Result, SectileError } from '@sectile/core/result'

export type TabularRowID = string
export type TabularGroupID = string
export type TabularColumnID = string
export type TabularHeaderNodeID = string
export type TabularCellID = string
export type TabularDescriptorID = string
export type TabularPolicyKey = string
export type TabularProjectionGeneration = number

export type TabularQueryValue =
  | null
  | boolean
  | number
  | string
  | readonly TabularQueryValue[]
  | { readonly [key: string]: TabularQueryValue }

export type TabularWireValue = TabularQueryValue

export type TabularCellRecord = Readonly<Record<TabularColumnID, TabularWireValue>>
export type TabularWireCells<Cells extends object> = Readonly<{
  [Column in keyof Cells]: Extract<Cells[Column], TabularWireValue>;
}>

export interface TabularCellAddress {
  readonly rowID: TabularRowID
  readonly columnID: TabularColumnID
}

export type TabularColumnCapability =
  | 'sort'
  | 'filter'
  | 'group'
  | 'aggregate'
  | 'pivot'
  | 'edit'

export type TabularPinRegion = 'start' | 'center' | 'end'

export type TabularCommitMode = 'pessimistic' | 'optimistic'

export interface TabularColumnDefinition {
  readonly id: TabularColumnID
  readonly label?: string
  readonly capabilities?: readonly TabularColumnCapability[]
  /**
   * How an edit of this column commits. `pessimistic` (the default) leaves the projected value alone and marks the
   * cell busy until the host answers; `optimistic` shows the new value at once and removes it again if the commit fails.
   */
  readonly commit?: TabularCommitMode
  readonly initialVisible?: boolean
  readonly initialPin?: TabularPinRegion
  /**
   * Keeps this column, such as the one that selects rows, before every other one. It is pinned to the start while another
   * column is. No move or pin takes it from there. One column can lead, and it belongs to no header group.
   */
  readonly leading?: boolean
  readonly headerNodeID?: TabularHeaderNodeID
  /** First direction of the sort cycle. Defaults to 'ascending'. */
  readonly sortFirstDirection?: TabularSortDirection
  /** False gives a two-state cycle without a cleared state. Defaults to true. */
  readonly sortRemovable?: boolean
  /** Comparator policy key written into the sort descriptor. Defaults to 'text'. */
  readonly sortComparator?: TabularPolicyKey
  /** Grouping policy key written into the group descriptor by `toggle-column-group`. Defaults to 'equals'. */
  readonly groupPolicy?: TabularPolicyKey
  /** Initial inline size in pixels. A column with no size and no `grow` takes the size of its content. */
  readonly size?: number
  /** Smallest inline size, which a resize and the flex distribution never go below. */
  readonly minSize?: number
  /** Largest inline size, which a resize and the flex distribution never exceed. */
  readonly maxSize?: number
  /** Non-negative weight of the free inline space this column takes; 0, the default, takes none. */
  readonly grow?: number
  /** Whether a person may fit the column to its content, with Enter or a double click on its resize handle. */
  readonly autoSize?: boolean
  /** Merges runs of adjacent equal values of this column's body cells into one cell that spans rows. */
  readonly rowSpan?: TabularRowSpanDefinition
  /** Lets a body cell of this column span the columns after it, as many as the registered policy says. */
  readonly colSpan?: TabularColumnSpanDefinition
}

/**
 * Row merging by value. Equality is the registered `spanPolicies.equality` entry named by `equality`;
 * without one, adjacent primitive values merge when they are strictly equal and a null value never does.
 */
export interface TabularRowSpanDefinition {
  readonly kind: 'equal-adjacent'
  readonly equality?: TabularPolicyKey
}

/** Column merging by policy: the registered `spanPolicies.colSpan` entry returns the columns a cell spans. */
export interface TabularColumnSpanDefinition {
  readonly kind: 'policy'
  readonly policy: TabularPolicyKey
}

/** Whether two adjacent values of the column belong to one merged cell. */
export type TabularSpanEqualityPolicy = (
  leftValue: TabularWireValue,
  rightValue: TabularWireValue,
  columnID: TabularColumnID,
) => boolean

/** The columns, one or more, the body cell of a leaf row in a column spans, itself included. */
export type TabularColumnSpanPolicy = (row: TabularLeafRow, columnID: TabularColumnID) => number

/** Span policies live in the profile options, so a local and a remote source share the same keys. */
export interface TabularSpanPolicies {
  readonly equality?: Readonly<Record<TabularPolicyKey, TabularSpanEqualityPolicy>>
  readonly colSpan?: Readonly<Record<TabularPolicyKey, TabularColumnSpanPolicy>>
}

/**
 * One merged body cell: the cell that owns it and the rows and columns it covers, itself included.
 * The owner and every cell it covers share one object, so a cell is covered when its address is not the
 * owner's.
 */
export interface TabularCellSpan {
  readonly owner: TabularCellAddress
  readonly rows: number
  readonly columns: number
}

/** Why a span was cut shorter than a policy or a run of equal values asked for. */
export type TabularSpanDiagnostic =
  /** An earlier owner in row-major order already holds a cell the span would cover. */
  | { readonly code: 'span-overlap'; readonly owner: TabularCellAddress; readonly blockedBy: TabularCellAddress }
  /** A column span policy returned something other than a positive integer, or threw. */
  | { readonly code: 'invalid-span'; readonly owner: TabularCellAddress }
  /** A column names a span policy that the profile options do not register. */
  | { readonly code: 'unknown-span-policy'; readonly columnID: TabularColumnID; readonly policy: TabularPolicyKey }

/**
 * Every merged cell of the loaded rows, computed once per projection generation. `count` is the number
 * of merged cells; zero means no cell is merged, and `cells` is empty.
 */
export interface TabularSpanProjection {
  readonly count: number
  readonly cells: ReadonlyMap<TabularRowID, ReadonlyMap<TabularColumnID, TabularCellSpan>>
  /** The first diagnostics in row-major order, at most `TABULAR_SPAN_DIAGNOSTIC_LIMIT`. */
  readonly diagnostics: readonly TabularSpanDiagnostic[]
  /** How many diagnostics arose, including those past the stored ones. */
  readonly diagnosticCount: number
}

export type TabularHeaderNode =
  | {
      readonly kind: 'column'
      readonly id: TabularHeaderNodeID
      readonly columnID: TabularColumnID
      readonly label?: string
    }
  | {
      readonly kind: 'group'
      readonly id: TabularHeaderNodeID
      readonly label?: string
      readonly children: readonly TabularHeaderNode[]
    }

export interface TabularLeafRow<Cells extends object = TabularCellRecord> {
  readonly kind: 'leaf'
  readonly id: TabularRowID
  readonly cells: TabularWireCells<Cells>
}

export interface TabularGroupRow<Cells extends object = TabularCellRecord> {
  readonly kind: 'group'
  readonly id: TabularGroupID
  readonly parentGroupID: TabularGroupID | null
  readonly depth: number
  readonly expanded: boolean
  readonly cells: TabularWireCells<Cells>
  readonly contextOnly?: boolean
}

export type TabularRow<
  LeafCells extends object = TabularCellRecord,
  GroupCells extends object = LeafCells,
> = TabularLeafRow<LeafCells> | TabularGroupRow<GroupCells>

export interface TabularLimits {
  readonly maxIDCodeUnits: number
  readonly maxRows: number
  readonly maxColumns: number
  readonly maxProjectedCells: number
  readonly maxGroupDepth: number
  readonly maxSortRules: number
  readonly maxFilterRules: number
  readonly maxGroupDescriptors: number
  readonly maxAggregateDescriptors: number
  readonly maxPivotDescriptors: number
  readonly maxPivotColumns: number
  readonly maxSelectionIDs: number
  readonly maxScanRecords: number
  readonly maxQueryValueDepth: number
  readonly maxQueryValueCodeUnits: number
  readonly maxQueryValueNodes: number
  /** Page-to-cursor entries kept for cursor pagination, at least 2 (the current and the next page). Farthest from the current page are evicted. */
  readonly maxRetainedCursors: number
  /** Rows kept across window blocks. Blocks farthest from the viewport are evicted. Defaults to `maxRows`. */
  readonly maxRetainedWindowRows: number
  /** Cells the host may mark loading or failed at once. A further `set-cell-status` fails. */
  readonly maxCellStatuses: number
  /** Most rows or columns one merged body cell spans. */
  readonly maxCellSpan: number
  /**
   * Cells held by every retained commit record, pending, failed and saved. Saved records give way first, oldest
   * first; a request that pending and failed cells alone would push past it fails with `commit-ceiling-exceeded`.
   * Defaults to `maxProjectedCells`.
   */
  readonly maxCommitCells: number
  /**
   * Cells one cell range may cover: the rows and columns between its ends, in the projected order, whether or not
   * each of them holds a cell. A range beyond it is refused with `range-cell-ceiling-exceeded`, which also bounds
   * what one copy reads and one paste writes. Defaults to `maxProjectedCells`.
   */
  readonly maxRangeCells: number
}

export type TabularSortDirection = 'ascending' | 'descending'

export interface TabularSort {
  readonly id: TabularDescriptorID
  readonly columnID: TabularColumnID
  readonly direction: TabularSortDirection
  readonly comparator: TabularPolicyKey
  /** Null placement, independent of the direction. Canonical form is 'last'. */
  readonly nulls?: 'first' | 'last'
}

export interface TabularFilter {
  readonly id: TabularDescriptorID
  readonly scope: 'global' | 'column'
  readonly columnID?: TabularColumnID
  readonly predicate: TabularPolicyKey
  readonly value: TabularQueryValue
  readonly enabled?: boolean
}

/** What a column's filter holds, which is also the control that writes it. */
export type TabularFilterKind = 'text' | 'choice' | 'multiple' | 'number' | 'date' | 'toggle'

export interface TabularGroup {
  readonly id: TabularDescriptorID
  readonly columnID: TabularColumnID
  readonly policy: TabularPolicyKey
}

export interface TabularAggregate {
  readonly id: TabularDescriptorID
  readonly columnID: TabularColumnID
  readonly policy: TabularPolicyKey
}

export interface TabularPivot {
  readonly id: TabularDescriptorID
  readonly columnID: TabularColumnID
  readonly valuePolicy: TabularPolicyKey
  readonly aggregateIDs: readonly TabularDescriptorID[]
}

export interface TabularQuery {
  readonly sort: readonly TabularSort[]
  readonly filters: readonly TabularFilter[]
  readonly groups: readonly TabularGroup[]
  readonly aggregates: readonly TabularAggregate[]
  readonly pivots: readonly TabularPivot[]
}

export interface TabularQueryInput {
  readonly sort?: readonly TabularSort[]
  readonly filters?: readonly TabularFilter[]
  readonly groups?: readonly TabularGroup[]
  readonly aggregates?: readonly TabularAggregate[]
  readonly pivots?: readonly TabularPivot[]
}

export type TabularQueryChangeReason = 'sort' | 'filter' | 'search' | 'group' | 'aggregate' | 'pivot' | 'replace'

export interface TabularQueryChangeDetails {
  readonly reason: TabularQueryChangeReason
}

export type TabularQueryEvent =
  | { readonly type: 'set-sort'; readonly sort: readonly TabularSort[] }
  | { readonly type: 'set-filters'; readonly filters: readonly TabularFilter[] }
  | { readonly type: 'set-filter'; readonly filter: TabularFilter }
  | { readonly type: 'remove-filter'; readonly id: TabularDescriptorID }
  | { readonly type: 'clear-filters'; readonly scope?: TabularFilter['scope'] }
  | { readonly type: 'set-groups'; readonly groups: readonly TabularGroup[] }
  | { readonly type: 'set-aggregates'; readonly aggregates: readonly TabularAggregate[] }
  | { readonly type: 'set-pivots'; readonly pivots: readonly TabularPivot[] }
  | { readonly type: 'reset' }

export type TabularRowSelection =
  | { readonly kind: 'explicit-rows'; readonly rowIDs: readonly TabularRowID[] }
  | {
      readonly kind: 'all-matching'
      readonly sourceGeneration: number
      /** Changes only when the matching set changes: a filter, a group or the source. Sorting keeps it. */
      readonly matchRevision: number
      readonly excludedRowIDs: readonly TabularRowID[]
    }

export type TabularBulkSelectionState = 'unchecked' | 'indeterminate' | 'checked'

/** How many rows a person can select at once: none, one that a new choice replaces, or any number. */
export type TabularSelectionMode = 'none' | 'single' | 'multiple'

/** What may be selected. `isRowSelectable` is read once per row a toggle, range or bulk event touches. */
export interface TabularSelectionRules {
  readonly mode: TabularSelectionMode
  /** A toggle of a row for which this is false is rejected; ranges and bulk events skip it. */
  readonly isRowSelectable: (rowID: TabularRowID) => boolean
}

/**
 * The row a range extends from. It is scoped by the source generation and the query revision, so it
 * stops counting as soon as either changes, and by the projected rows, so it counts again only while its
 * row is loaded.
 */
export interface TabularSelectionAnchor {
  readonly rowID: TabularRowID
  readonly sourceGeneration: number
  readonly queryRevision: number
}

export interface TabularGroupSelectionScope {
  readonly groupID: TabularGroupID
  readonly sourceGeneration: number
  readonly matchRevision: number
  readonly rowSelectionRevision: number
  readonly membershipRevision: number
}

export interface TabularGroupSelectionAggregate {
  readonly scope: TabularGroupSelectionScope
  readonly totalLeafCount: number
  readonly selectedLeafCount: number
}

export interface TabularGroupSelectionIntent {
  readonly requestID: number
  readonly scope: TabularGroupSelectionScope
  readonly selected: boolean
  readonly rowSelection: TabularRowSelection
  readonly changedRowCount: number
}

export interface TabularGroupSelectionProjection {
  readonly state: TabularBulkSelectionState | 'unavailable'
  /** The group's own reasons: no current aggregate or no leaves. */
  readonly disabled: boolean
  /** This group's request is in flight. */
  readonly pending: boolean
  /** Any group's request is in flight. */
  readonly blocked: boolean
}

export interface TabularGroupSelectionState {
  readonly membershipRevision: number | null
  readonly requestRevision: number
  readonly pending: TabularGroupSelectionIntent | null
  readonly error: TabularError | null
}

export interface TabularColumnState {
  readonly order: readonly TabularColumnID[]
  readonly hidden: readonly TabularColumnID[]
  readonly pinnedStart: readonly TabularColumnID[]
  readonly pinnedEnd: readonly TabularColumnID[]
}

/** Where a column moves, among the visible columns of its own pin region. */
export type TabularColumnMoveTarget =
  | { readonly before: TabularColumnID; readonly after?: never }
  | { readonly after: TabularColumnID; readonly before?: never }
  | 'start'
  | 'end'

/** The inline sizes of a column list, aligned with the list that was resolved. */
export interface TabularColumnExtents {
  /** Pixels per column, or null for a column that takes the size of its content. */
  readonly extents: readonly (number | null)[]
  /** Sum of the definite extents. */
  readonly total: number
}

/** Cumulative sticky offsets of one pinned region, aligned with the columns it was computed from. */
export interface TabularPinOffsets {
  /** Pixels of the region ahead of each column, from the region's own edge. */
  readonly offsets: readonly number[]
  /** The size each column takes; a column without a definite extent takes the default pinned size. */
  readonly sizes: readonly number[]
  readonly total: number
}

export type TabularAccessState =
  | {
      readonly kind: 'page'
      readonly page: number
      readonly itemsPerPage: number
      readonly visibleRowCount: number | null
      readonly pagination: PaginationState | null
    }
  | { readonly kind: 'window'; readonly window: CollectionWindowState<TabularRowID> }

export type TabularRequestState =
  | { readonly kind: 'idle'; readonly pendingRequest: null }
  | { readonly kind: 'pending'; readonly pendingRequest: TabularRequest }
  | { readonly kind: 'ready'; readonly pendingRequest: null }
  /** The host reported that the pending request failed; the accepted view, if any, is kept. */
  | {
      readonly kind: 'failed'
      readonly pendingRequest: null
      readonly failedRequest: TabularRequest
      readonly error: unknown
      readonly retryable: boolean
      /**
       * Groups the failed request opened or closed that the accepted view still shows otherwise, in
       * view order. They keep what the view shows; bounded by its rows.
       */
      readonly failedGroups: readonly TabularGroupID[]
    }

export type TabularCount =
  | { readonly kind: 'known'; readonly value: number }
  | { readonly kind: 'unknown' }

/** What a table is showing, derived from the request state, the accepted view and the enabled filters. */
export type TabularLoadStatus =
  | 'not-loaded'
  | 'loading-initial'
  | 'refetching'
  | 'ready'
  | 'stale'
  | 'empty-no-data'
  | 'empty-no-matches'
  | 'error-initial'
  | 'error-refetch'

/** The host's account of a failed request. */
export interface TabularRequestFailure {
  readonly error: unknown
  /** Whether asking again can succeed. Defaults to true. */
  readonly retryable?: boolean
}

/**
 * The settled status and counts last announced, kept so an unchanged view is not announced again.
 * `loadedRowCount` only distinguishes announcements while the matching count is unknown.
 */
export interface TabularLoadAnnouncementKey {
  readonly status: TabularLoadStatus
  readonly matchingLeafCount: number | null
  readonly loadedRowCount: number
}

/** What the host reports about one cell whose value loads or fails independently of its row. */
export interface TabularCellStatusEntry {
  readonly status: 'loading' | 'error'
  /** The host's account of the failure, kept for `error` only. */
  readonly error?: unknown
}

/**
 * Host-driven cell display state, indexed row then column so a projection finds a row's statuses with
 * one lookup and skips rows without any. Entries belong to the source generation the state carries:
 * a source replacement starts the map over, and authoritative row removal prunes it. `count` is the
 * number of entries, which `limits.maxCellStatuses` bounds; zero means a projection need not look.
 */
export interface TabularCellStatuses {
  readonly count: number
  readonly rows: ReadonlyMap<TabularRowID, ReadonlyMap<TabularColumnID, TabularCellStatusEntry>>
}

/**
 * What one cell shows, most urgent first: `saving`, `save-failed`, `loading`, `error`, `saved`. The
 * first two and the last come from the cell's commit, the middle two from the host's cell status.
 */
export type TabularCellDisplayState = 'saving' | 'save-failed' | 'loading' | 'error' | 'saved'

/** One cell's new value in a commit, with the value it replaces and how it commits. */
export interface TabularValueChange {
  readonly cell: TabularCellAddress
  readonly value: TabularWireValue
  /** The value the cell had in the accepted view when the change was made, which a source compares before it writes. */
  readonly baseValue: TabularWireValue
  readonly mode: TabularCommitMode
}

/** The input of `commit-values`: Tabular fills `baseValue` and `mode` unless the caller captured them earlier. */
export interface TabularValueChangeInput {
  readonly cell: TabularCellAddress
  readonly value: TabularWireValue
  readonly baseValue?: TabularWireValue
}

export type TabularCommitStatus = 'pending' | 'failed' | 'saved'

/**
 * One commit request. `liveCells` counts the changes whose cell still points at this record in the cell
 * index; a failed or saved record with none left is dropped. A partial failure lists its failed cells and
 * saves the others.
 */
export interface TabularCommitRecord {
  readonly requestID: number
  readonly status: TabularCommitStatus
  readonly changes: readonly TabularValueChange[]
  readonly failedCells: ReadonlyMap<TabularRowID, ReadonlySet<TabularColumnID>> | null
  readonly error: unknown
  readonly liveCells: number
  /** How many of `changes` commit optimistically; the projection overlays them while the record is pending. */
  readonly optimisticCells: number
}

export interface TabularCommitEntry {
  readonly requestID: number
  readonly change: TabularValueChange
}

/**
 * Per-request commit records plus a row then column index of the newest change for each cell, so a
 * projection finds a row's commits with one lookup and skips rows without any. `cellCount` is the
 * number of changes in every retained record and `pendingOptimistic` the optimistic changes still
 * pending; both are zero when nothing needs reading.
 */
export interface TabularCommits {
  readonly cellCount: number
  readonly pendingOptimistic: number
  readonly records: ReadonlyMap<number, TabularCommitRecord>
  readonly rows: ReadonlyMap<TabularRowID, ReadonlyMap<TabularColumnID, TabularCommitEntry>>
}

/** What a cell's newest commit says about it; `error` is the host's account of a failure. */
export interface TabularCellCommit {
  readonly status: TabularCommitStatus
  readonly requestID: number
  readonly value: TabularWireValue
  readonly baseValue: TabularWireValue
  readonly mode: TabularCommitMode
  readonly error?: unknown
}

/** The state of a group row whose children are on their way or failed to arrive. */
export type TabularGroupStatus = 'loading' | 'error'

/**
 * What one request asks for. A page names the cursor that reaches it (null for the first page and
 * for offset sources). A window names one block of rows; `direction` and `anchorRowID` forward the
 * pending Core window request that caused it.
 */
export type TabularAccessRange =
  | {
      readonly kind: 'page'
      readonly page: number
      readonly itemsPerPage: number
      readonly cursor: string | null
    }
  | {
      readonly kind: 'window'
      readonly start: number
      readonly count: number
      readonly direction?: CollectionWindowDirection
      readonly anchorRowID?: TabularRowID
    }

/**
 * What a page response says about its neighbours. `hasNextPage` is required, because it is how a
 * page with an unknown total tells whether to offer next. A source that pages by cursor names the
 * cursor that reaches each neighbour, or null when there is none. A next cursor beside `hasNextPage: false`,
 * such as the one of the last row, leads nowhere.
 */
export interface TabularPageInfo {
  readonly hasNextPage: boolean
  readonly nextCursor?: string | null
  readonly previousCursor?: string | null
}

/** One retained run of window rows: positions `start` to `start + count - 1`, in `TabularView.rows` order. */
export interface TabularWindowBlock {
  readonly start: number
  readonly count: number
}

/** A run of window positions that is not loaded. `count` is null for the open end of an unknown total. */
export interface TabularRowGap {
  readonly kind: 'gap'
  readonly start: number
  readonly count: number | null
}

/**
 * The detail of one expanded leaf row, projected right after it. A detail has no row ID: it is found
 * through its parent and never through `rowByID`, and it carries no cells of its own.
 */
export interface TabularDetailRow {
  readonly kind: 'detail'
  readonly parentRowID: TabularRowID
}

/** A projected row sequence entry: a row, the detail of an expanded row, or one gap for each unloaded range of a window. */
export type TabularProjectedRow<Row extends TabularRow = TabularRow> = Row | TabularRowGap | TabularDetailRow

/**
 * The known pages of one source, query and page size, and the cursors that reach them. Another one starts over, and
 * another expansion keeps the cursors alone.
 */
export interface TabularPageCursors extends PageTrail {
  readonly sourceGeneration: number
  readonly queryRevision: number
  readonly expansionRevision: number
  readonly itemsPerPage: number
  /** The page a new page size led to, up to which the pages of that size are known before the first answer with it. */
  readonly resized?: { readonly itemsPerPage: number; readonly pageCount: number }
}

/**
 * Rows by identity, which only an export asks for: the loaded rows a selection names are read from the
 * view, and the rest from the source in one request bounded by `limits.maxSelectionIDs`. A controller never
 * issues it, so it never reaches a view; a source answers with the rows it holds, in request order, and
 * leaves out the identities it does not know.
 */
export interface TabularRowsAccess {
  readonly kind: 'rows'
  readonly rowIDs: readonly TabularRowID[]
}

/** What a request may ask for: what a view shows, or an export's rows by identity. */
export type TabularRequestAccess = TabularAccessRange | TabularRowsAccess

export interface TabularRequest {
  readonly protocolVersion: 1
  readonly requestID: number
  readonly sourceGeneration: number
  readonly queryRevision: number
  readonly expansionRevision: number
  readonly query: TabularQuery
  readonly expansion: readonly TabularGroupID[]
  readonly access: TabularRequestAccess
  readonly columnSchemaRevision: number
}

export interface TabularColumnSchema {
  readonly revision: number
  readonly columns: readonly TabularColumnDefinition[]
  readonly headers: readonly TabularHeaderNode[]
}

export interface TabularHeaderLayout {
  readonly headerNodeID: TabularHeaderNodeID
  readonly columnID: TabularColumnID | null
  readonly columnIndex: number
  readonly colSpan: number
  readonly rowSpan: number
  readonly depth: number
}

export interface TabularView<Row extends TabularRow = TabularRow> {
  readonly requestID: number
  readonly sourceGeneration: number
  readonly queryRevision: number
  readonly expansionRevision: number
  readonly viewRevision: number
  readonly access: TabularAccessRange
  readonly matchingLeafCount: TabularCount
  readonly visibleRowCount: TabularCount
  readonly rows: readonly Row[]
  readonly columnSchema: TabularColumnSchema
  /** The accepted page response's neighbours; null for windows and for sources that send none. */
  readonly pageInfo: TabularPageInfo | null
  /** The retained window runs that make up `rows`; null for page access. */
  readonly windowBlocks: readonly TabularWindowBlock[] | null
}

export type TabularResolvedRow<
  LeafCells extends object = TabularCellRecord,
  GroupCells extends object = LeafCells,
> = TabularRow<LeafCells, GroupCells>

export interface TabularViewResponse<Row extends TabularRow = TabularRow> {
  readonly protocolVersion: 1
  readonly requestID: number
  readonly sourceGeneration: number
  readonly queryRevision: number
  readonly expansionRevision: number
  readonly viewRevision: number
  readonly access: TabularRequestAccess
  readonly matchingLeafCount: TabularCount
  readonly visibleRowCount: TabularCount
  readonly rows: readonly Row[]
  readonly columnSchema: TabularColumnSchema
  readonly removedRowIDs: readonly TabularRowID[]
  /**
   * What a page response knows about its neighbours. A page response with an unknown `visibleRowCount` and without it
   * keeps the count that an earlier page of the same query told; without one it is the last page.
   */
  readonly pageInfo?: TabularPageInfo
  /**
   * Whether the source holds a row, from a source that has all of its rows at hand. A row that the source of the view
   * before held and this one does not is removed, as if `removedRowIDs` named it. The client source tells it with a
   * property that is not enumerable, because a function cannot travel, so a copy of its answer has to name it.
   */
  readonly hasRow?: (rowID: TabularRowID) => boolean
}

export type TabularAccessorPolicy<RecordValue> = (
  record: RecordValue,
  columnID: TabularColumnID,
) => TabularWireValue

/** Receives values read once per record. Never receives null: `nulls` places those first. */
export type TabularComparisonPolicy = (
  leftValue: TabularWireValue,
  rightValue: TabularWireValue,
  descriptor: TabularSort,
) => number

export type TabularPredicatePolicy<RecordValue> = (
  record: RecordValue,
  descriptor: TabularFilter,
  getValue: TabularAccessorPolicy<RecordValue>,
) => boolean

export interface TabularGroupingValue {
  readonly groupID: TabularGroupID
  readonly label: TabularWireValue
}

export type TabularGroupingPolicy = (
  value: TabularWireValue,
  descriptor: TabularGroup,
  details: { readonly depth: number; readonly parentGroupID: TabularGroupID | null },
) => TabularGroupingValue

export type TabularAggregationPolicy<RecordValue> = (
  records: readonly RecordValue[],
  descriptor: TabularAggregate,
  getValue: TabularAccessorPolicy<RecordValue>,
) => TabularWireValue

export interface TabularPivotValue<RecordValue = unknown> {
  readonly column: TabularColumnDefinition
  readonly header: TabularHeaderNode
  readonly aggregateID: TabularDescriptorID
  matches(record: RecordValue): boolean
}

export type TabularPivotPolicy<RecordValue> = (
  records: readonly RecordValue[],
  descriptor: TabularPivot,
  getValue: TabularAccessorPolicy<RecordValue>,
) => readonly TabularPivotValue<RecordValue>[]

export interface TabularClientPolicies<RecordValue> {
  readonly comparators?: Readonly<Record<TabularPolicyKey, TabularComparisonPolicy>>
  readonly predicates?: Readonly<Record<TabularPolicyKey, TabularPredicatePolicy<RecordValue>>>
  readonly grouping?: Readonly<Record<TabularPolicyKey, TabularGroupingPolicy>>
  readonly aggregation?: Readonly<Record<TabularPolicyKey, TabularAggregationPolicy<RecordValue>>>
  readonly pivot?: Readonly<Record<TabularPolicyKey, TabularPivotPolicy<RecordValue>>>
}

export interface TabularClientSourceOptions<RecordValue> {
  readonly records: readonly RecordValue[]
  readonly columnSchema: TabularColumnSchema
  readonly getRowID: (record: RecordValue, index: number) => TabularRowID
  readonly getValue: TabularAccessorPolicy<RecordValue>
  /**
   * Defaults to 'eager'. 'access-range' materializes cells for the requested
   * rows and their context ancestors. Values must be stable within a source
   * generation. Query policies may still read values outside those rows.
   * Cell errors surface when a row is materialized. Only the last successful
   * window and its context are retained for reuse.
   */
  readonly cellMaterialization?: 'eager' | 'access-range'
  readonly policies?: TabularClientPolicies<RecordValue>
  readonly limits?: Partial<TabularLimits>
}

export interface TabularSource {
  resolve(request: TabularRequest): TabularResult<TabularViewResponse>
}

/** What a resolver can rely on from the host's abort signal; the DOM `AbortSignal` satisfies it. */
export interface TabularAbortSignal {
  readonly aborted: boolean
  readonly reason?: unknown
  throwIfAborted(): void
  addEventListener(type: 'abort', listener: () => void, options?: { readonly once?: boolean }): void
  removeEventListener(type: 'abort', listener: () => void): void
}

/**
 * Answers one request, now or later. The signal aborts when the request is canceled, superseded
 * or times out; a resolver that ignores it only wastes work, because stale answers are rejected.
 * Hosts that own a real signal name it, as `TabularResolver<AbortSignal>`.
 */
export interface TabularResolver<
  Signal extends TabularAbortSignal = TabularAbortSignal,
  Response extends TabularViewResponse = TabularViewResponse,
> {
  (request: TabularRequest, context: { readonly signal: Signal }): Response | Promise<Response>
  /**
   * The columns the resolver will answer with. A controller that knows them can start with a query, a column
   * state or a header before its first answer; they are not an answer, so the first request is still made.
   */
  readonly columnSchema?: Pick<TabularColumnSchema, 'columns' | 'headers'>
}

export type TabularAcceptedViewState<Row extends TabularRow = TabularRow> =
  | { readonly kind: 'none' }
  /** `moved` tells rows that only another page put aside. They answer again when the table goes back to theirs. */
  | { readonly kind: 'stale'; readonly view: TabularView<Row>; readonly moved: boolean }
  | { readonly kind: 'current'; readonly view: TabularView<Row> }

export interface TabularState {
  readonly query: TabularQuery
  readonly rowSelection: TabularRowSelection
  readonly rowSelectionRevision: number
  /** Where a Shift range starts; read it through `getTabularSelectionAnchor`, which checks that it still applies. */
  readonly selectionAnchor: TabularSelectionAnchor | null
  readonly groupSelection: TabularGroupSelectionState
  readonly columnState: TabularColumnState
  readonly accessState: TabularAccessState
  readonly expansion: readonly TabularGroupID[]
  /**
   * The leaf rows whose detail is open. It never reaches a request and never advances a revision: a
   * detail is content under its row, not a different set of rows. IDs of rows that are not loaded stay.
   */
  readonly detailExpansion: readonly TabularRowID[]
  readonly queryRevision: number
  /** Advances only when a filter or group change alters which rows match; sorting leaves it. */
  readonly matchRevision: number
  readonly expansionRevision: number
  readonly sourceGeneration: number
  readonly requestRevision: number
  /** The query revision that was last asked for. It stays behind `queryRevision` while a new query waits for the owner of the page. */
  readonly requestedQueryRevision: number
  readonly columnSchemaRevision: number
  readonly projectionGeneration: TabularProjectionGeneration
  readonly requestState: TabularRequestState
  readonly acceptedViewState: TabularAcceptedViewState
  readonly pageCursors: TabularPageCursors
  /** Cleared by a source replacement; compared when a request settles. */
  readonly announcedLoad: TabularLoadAnnouncementKey | null
  /** Host-driven loading and failure of single cells; cleared by a source replacement. */
  readonly cellStatuses: TabularCellStatuses
  /** Pending, failed and saved value commits; cleared by a source replacement, pruned by authoritative row removal. */
  readonly commits: TabularCommits
  /** The cells in every retained commit record: what `limits.maxCommitCells` bounds. Zero lets a projection skip the commit index. */
  readonly commitCellCount: number
  /** The counter behind commit request IDs. */
  readonly commitRevision: number
}

export interface TabularSnapshot {
  readonly revision: number
  readonly state: TabularState
}

export interface TabularControlledValues {
  readonly query?: TabularQuery
  readonly rowSelection?: TabularRowSelection
  readonly columnState?: TabularColumnState
  readonly accessState?: TabularAccessState
  readonly expansion?: readonly TabularGroupID[]
  readonly detailExpansion?: readonly TabularRowID[]
}

export interface TabularControlledOwnership {
  readonly query?: boolean
  readonly rowSelection?: boolean
  readonly columnState?: boolean
  readonly accessState?: boolean
  readonly expansion?: boolean
  readonly detailExpansion?: boolean
}

export interface TabularOptions {
  readonly columns: readonly TabularColumnDefinition[]
  readonly headers?: readonly TabularHeaderNode[]
  readonly limits?: Partial<TabularLimits>
  /** Rules a sort gesture may append before the lowest-priority rule is evicted. Defaults to `limits.maxSortRules`. */
  readonly sortRuleLimit?: number
  /** Rows per window block. Window access loads and retains aligned blocks of this size. Defaults to 100. */
  readonly windowBlockSize?: number
  /** The policies the `rowSpan` and `colSpan` fields of columns name. */
  readonly spanPolicies?: TabularSpanPolicies
  /** How many rows can be selected. Defaults to `multiple`; `single` replaces the selection and rejects every bulk event. */
  readonly selectionMode?: TabularSelectionMode
  /** Rows for which this is false cannot be toggled, and ranges and bulk selection skip them. Defaults to every row. */
  readonly isRowSelectable?: (rowID: TabularRowID) => boolean
  readonly controlled?: TabularControlledOwnership
  readonly initialValues?: TabularControlledValues
}

export interface TabularModel {
  readonly columns: readonly TabularColumnDefinition[]
  readonly headers: readonly TabularHeaderNode[]
  readonly limits: TabularLimits
  readonly sortRuleLimit: number
  readonly windowBlockSize: number
  readonly spanPolicies: TabularSpanPolicies
  readonly selection: TabularSelectionRules
  readonly controlled: Required<TabularControlledOwnership>
  readonly initialValues: TabularControlledValues
}

export type TabularSelectionTarget =
  | TabularRowSelection
  | {
      readonly kind: 'group-leaves'
      readonly sourceGeneration: number
      readonly matchRevision: number
      readonly groupID: TabularGroupID
      readonly excludedRowIDs: readonly TabularRowID[]
      readonly intent?: TabularGroupSelectionIntent
    }

export type TabularCommand =
  | { readonly type: 'request-view'; readonly request: TabularRequest }
  | { readonly type: 'request-bulk-selection'; readonly target: TabularSelectionTarget }
  /** A request settled in a status or count the previous settlement did not announce. */
  | {
      readonly type: 'announce-load'
      readonly status: TabularLoadStatus
      readonly matchingLeafCount: TabularCount
      readonly loadedRowCount: number
    }
  /**
   * A gesture changed many rows at once. `count` is the rows the gesture covered for `select` and
   * `deselect`, the rows the source matches for `all-matching` (unknown when it does not say), and 0 for `clear`.
   */
  | {
      readonly type: 'announce-selection'
      readonly change: 'select' | 'deselect' | 'all-matching' | 'clear'
      readonly count: TabularCount
    }
  /** A column moved; `index` is its new one-based position among the `count` visible columns. */
  | {
      readonly type: 'announce-column-move'
      readonly columnID: TabularColumnID
      readonly index: number
      readonly count: number
    }
  /**
   * The host is asked to load one cell again. The cell keeps its status until the host sets or clears
   * it; `sourceGeneration` is what an answer may echo to be refused after a source replacement.
   */
  | {
      readonly type: 'request-cell-reload'
      readonly cell: TabularCellAddress
      readonly sourceGeneration: number
    }
  /**
   * The host is asked to write changes. `scope` is the source generation they were made under. The host
   * answers with `resolve-value-commit` or `fail-value-commit`; an answer after the source was replaced is stale.
   */
  | {
      readonly type: 'request-value-commit'
      readonly requestID: number
      readonly scope: number
      readonly changes: readonly TabularValueChange[]
    }
  /** Pending commits a source replacement or reset dropped: whatever works on them can stop. */
  | { readonly type: 'cancel-value-commits'; readonly requestIDs: readonly number[] }
  /** A commit failed: `cell` is the first failed cell and `count` how many failed. */
  | { readonly type: 'announce-commit-failure'; readonly cell: TabularCellAddress; readonly count: number }

export type TabularLimitErrorCode =
  | 'id-code-unit-ceiling-exceeded'
  | 'row-ceiling-exceeded'
  | 'column-ceiling-exceeded'
  | 'projected-cell-ceiling-exceeded'
  | 'group-depth-ceiling-exceeded'
  | 'sort-rule-ceiling-exceeded'
  | 'filter-rule-ceiling-exceeded'
  | 'group-descriptor-ceiling-exceeded'
  | 'aggregate-descriptor-ceiling-exceeded'
  | 'pivot-descriptor-ceiling-exceeded'
  | 'pivot-column-ceiling-exceeded'
  | 'selection-id-ceiling-exceeded'
  | 'scan-record-ceiling-exceeded'
  | 'query-value-depth-ceiling-exceeded'
  | 'query-value-code-unit-ceiling-exceeded'
  | 'query-value-node-ceiling-exceeded'
  | 'cell-status-ceiling-exceeded'
  | 'commit-ceiling-exceeded'
  | 'range-cell-ceiling-exceeded'

export type TabularErrorCode =
  | TabularLimitErrorCode
  | 'invalid-limit'
  | 'invalid-id'
  | 'invalid-cell-codec'
  | 'invalid-column-definition'
  | 'invalid-column-move'
  | 'invalid-span-policy'
  | 'invalid-header-node'
  | 'invalid-query-value'
  | 'invalid-query-descriptor'
  | 'invalid-query-event'
  | 'invalid-data-table-event'
  | 'invalid-source'
  | 'source-policy-failed'
  | 'missing-policy-key'
  | 'missing-column-capability'
  | 'duplicate-identity'
  | 'invalid-controlled-shape'
  | 'controlled-value-required'
  | 'controller-disposed'
  | 'stale-revision'
  | 'revision-ceiling-reached'
  | 'profile-view-mismatch'
  | 'response-envelope-mismatch'
  | 'stale-request'
  | 'stale-source-generation'
  | 'stale-query-revision'
  | 'stale-view-revision'
  | 'invalid-selection-range'
  | 'invalid-selection-mode'
  | 'selection-mode-rejected'
  | 'row-not-selectable'
  | 'invalid-cell-move'
  | 'group-selection-unavailable'
  | 'group-selection-pending'
  | 'invalid-group-selection-delta'
  | 'group-selection-failed'
  | 'invalid-edit-target'
  | 'invalid-edit-value'
  | 'edit-commit-pending'
  | 'edit-conflict'
  | 'duplicate-source-executor'
  | 'cursor-unavailable'
  | 'invalid-cell-range'
  | 'invalid-interchange-options'
  | 'interchange-aborted'
  | 'interchange-failed'

export type TabularResult<T> = Result<T, TabularErrorCode>
export type TabularError = SectileError<TabularErrorCode>
export type { ErrorClass }
