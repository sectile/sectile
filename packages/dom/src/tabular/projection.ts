import type {
  TabularCellAddress,
  TabularCellStatuses,
  TabularCommits,
  TabularSnapshot,
  TabularView,
  TabularColumnCapability,
  TabularColumnDefinition,
  TabularColumnID,
  TabularColumnMoveTarget,
  TabularGroupID,
  TabularGroupStatus,
  TabularHeaderNode,
  TabularHeaderNodeID,
  TabularLoadStatus,
  TabularRowID,
  TabularSpanProjection,
} from '@sectile/tabular'
import {
  getTabularCellDisplayState,
  getTabularCellSpan,
  getTabularHeaderRowCount,
  getTabularLoadStatus,
  getTabularRowTotal,
  isTabularCellCovered,
  moveTabularColumn,
  projectTabularDetails,
  projectTabularHeaders,
} from '@sectile/tabular/model'
import type {
  TabularHeaderMetrics,
  TabularDOMHeaderReference,
  ResolvedTabularHeaderReference,
} from './tabular.contracts.js'
import {
  stableIDElementToken,
} from '../identity.js'

export function currentView(snapshot: TabularSnapshot): TabularView | null {
  return snapshot.state.acceptedViewState.kind === 'none' ? null : snapshot.state.acceptedViewState.view
}

export function orderedColumnIDs(snapshot: TabularSnapshot): readonly TabularColumnID[] {
  const state = snapshot.state.columnState
  const hidden = new Set(state.hidden)
  const start = new Set(state.pinnedStart)
  const end = new Set(state.pinnedEnd)
  const visible = state.order.filter((id) => !hidden.has(id))
  return Object.freeze([
    ...visible.filter((id) => start.has(id)),
    ...visible.filter((id) => !start.has(id) && !end.has(id)),
    ...visible.filter((id) => end.has(id)),
  ])
}

export function headerMetrics(snapshot: TabularSnapshot): readonly TabularHeaderMetrics[] {
  const columns = orderedColumnIDs(snapshot)
  const columnIndexes = new Map<TabularColumnID, number>()
  for (let index = 0; index < columns.length; index += 1) columnIndexes.set(columns[index]!, index + 1)
  return headerMetricsFromColumnIndexes(snapshot, columnIndexes)
}

export function headerMetricsFromColumnIndexes(
  snapshot: TabularSnapshot,
  columnIndexes: ReadonlyMap<TabularColumnID, number>,
): readonly TabularHeaderMetrics[] {
  const view = currentView(snapshot)
  return projectTabularHeaders(view?.columnSchema ?? { columns: [], headers: [] }, columnIndexes)
}

interface HeaderMetricIndex {
  readonly schema: TabularView['columnSchema'] | null
  readonly byNodeID: ReadonlyMap<TabularHeaderNodeID, TabularHeaderMetrics>
  readonly byColumnID: ReadonlyMap<TabularColumnID, TabularHeaderMetrics>
}

// Column state and schema are immutable owners; one index per pair keeps header
// resolution O(1) after one O(columns + header nodes) build.
const headerMetricIndexes = new WeakMap<TabularSnapshot['state']['columnState'], HeaderMetricIndex>()

function headerMetricIndex(snapshot: TabularSnapshot): HeaderMetricIndex {
  const schema = currentView(snapshot)?.columnSchema ?? null
  const retained = headerMetricIndexes.get(snapshot.state.columnState)
  if (retained !== undefined && retained.schema === schema) return retained
  const byNodeID = new Map<TabularHeaderNodeID, TabularHeaderMetrics>()
  const byColumnID = new Map<TabularColumnID, TabularHeaderMetrics>()
  for (const metric of headerMetrics(snapshot)) {
    if (!byNodeID.has(metric.headerNodeID)) byNodeID.set(metric.headerNodeID, metric)
    if (metric.columnID !== null && !byColumnID.has(metric.columnID)) byColumnID.set(metric.columnID, metric)
  }
  const index = Object.freeze({ schema, byNodeID, byColumnID })
  headerMetricIndexes.set(snapshot.state.columnState, index)
  return index
}

/** Header rows ahead of the body, which `aria-rowindex` and `aria-rowcount` count. */
export function headerRowCount(snapshot: TabularSnapshot): number {
  const schema = currentView(snapshot)?.columnSchema
  return schema === undefined ? 0 : getTabularHeaderRowCount(schema)
}

/**
 * `aria-rowcount`: header rows, the row total and the open details of loaded rows, or -1 while the
 * source reports no total, which WAI-ARIA requires. A detail counts as a row; one whose parent is
 * not loaded is left out, so the count never grows for rows that are not there. Absent before any
 * view, because nothing is rendered yet.
 */
export function rowCountAttribute(snapshot: TabularSnapshot): string | undefined {
  const view = currentView(snapshot)
  if (view === null) return undefined
  const total = getTabularRowTotal(view)
  return total < 0 ? '-1' : String(headerRowCount(snapshot) + total + projectTabularDetails(view, snapshot.state.detailExpansion).count)
}

/** Whether the leaf row's detail is open. One lookup in a set built once per expansion array. */
export function detailOpen(snapshot: TabularSnapshot, rowID: TabularRowID): boolean {
  return expandedGroupIDs(snapshot.state.detailExpansion).has(rowID)
}

/**
 * Attributes of the control that opens and closes a row's detail. It carries `aria-expanded` and
 * `aria-controls`; the detail row itself never does, because only a row that controls child rows may.
 */
export function detailDisclosureAttributes(
  snapshot: TabularSnapshot,
  options: { readonly rowID: TabularRowID; readonly disabled?: boolean; readonly controls?: string },
): { readonly 'aria-expanded': string; readonly 'aria-disabled': string; readonly 'aria-controls': string | undefined } {
  const open = detailOpen(snapshot, options.rowID)
  return {
    'aria-expanded': String(open),
    'aria-disabled': String(options.disabled === true),
    // The controlled element exists only while the detail is open.
    'aria-controls': open ? options.controls : undefined,
  }
}

/** `aria-rowindex` of the row at an absolute zero-based body position. */
export function rowIndexAttribute(snapshot: TabularSnapshot, position: number): string {
  return String(headerRowCount(snapshot) + position + 1)
}

export function resolveHeaderReference(
  snapshot: TabularSnapshot,
  reference: TabularDOMHeaderReference,
): ResolvedTabularHeaderReference {
  const metrics = headerMetricIndex(snapshot)
  const metric = reference.columnID === undefined
    ? metrics.byNodeID.get(reference.headerNodeID)
    : metrics.byColumnID.get(reference.columnID)
  const fallback = reference.columnID === undefined ? reference.headerNodeID : reference.columnID
  return Object.freeze({
    headerNodeID: metric?.headerNodeID ?? fallback,
    metric,
  })
}

const expandedGroupSets = new WeakMap<readonly TabularGroupID[], ReadonlySet<TabularGroupID>>()

/** Membership set for one immutable expansion array, built once per array. */
export function expandedGroupIDs(ids: readonly TabularGroupID[]): ReadonlySet<TabularGroupID> {
  let expanded = expandedGroupSets.get(ids)
  if (expanded === undefined) {
    expanded = new Set(ids)
    expandedGroupSets.set(ids, expanded)
  }
  return expanded
}

const columnIndexes = new WeakMap<TabularView['columnSchema'], ReadonlyMap<TabularColumnID, TabularColumnDefinition>>()

const NO_DEFINITIONS: ReadonlyMap<TabularColumnID, TabularColumnDefinition> = new Map()

/** The accepted view's column definitions by ID, indexed once per immutable schema; empty before any view. */
export function columnDefinitions(snapshot: TabularSnapshot): ReadonlyMap<TabularColumnID, TabularColumnDefinition> {
  const schema = currentView(snapshot)?.columnSchema
  if (schema === undefined) return NO_DEFINITIONS
  let index = columnIndexes.get(schema)
  if (index === undefined) {
    index = new Map(schema.columns.map((column) => [column.id, column]))
    columnIndexes.set(schema, index)
  }
  return index
}

/** The accepted view's definition of one column. */
function columnDefinition(snapshot: TabularSnapshot, columnID: TabularColumnID): TabularColumnDefinition | undefined {
  return columnDefinitions(snapshot).get(columnID)
}

/** Whether the accepted schema grants the column this capability; absent capabilities mean none. */
export function columnHasCapability(snapshot: TabularSnapshot, columnID: TabularColumnID, capability: TabularColumnCapability): boolean {
  return columnDefinition(snapshot, columnID)?.capabilities?.includes(capability) === true
}

/** Whether an accepted schema exists and withholds the capability; before any view the answer is unknown, not no. */
export function columnLacksCapability(snapshot: TabularSnapshot, columnID: TabularColumnID, capability: TabularColumnCapability): boolean {
  return currentView(snapshot) !== null && !columnHasCapability(snapshot, columnID, capability)
}

/**
 * Whether Tabular would accept a pointer move of the column to the gap before `beforeID` or, for a
 * request of `end`, to the end of its sibling group. It runs the model's own move on the accepted
 * column state, then checks that every header group keeps one contiguous interval in one pin region.
 */
export function columnMoveAllowed(snapshot: TabularSnapshot, columnID: TabularColumnID, request: 'end' | { readonly before: TabularColumnID }): boolean {
  const state = snapshot.state.columnState
  const headers = currentView(snapshot)?.columnSchema.headers ?? []
  let target: TabularColumnMoveTarget = request === 'end' ? 'end' : request
  if (request === 'end' && headers.length > 0) {
    const parents = new Map<TabularColumnID, string | null>()
    const walk = (nodes: readonly TabularHeaderNode[], parent: string | null): void => {
      for (const node of nodes) {
        if (node.kind === 'column') parents.set(node.columnID, parent)
        else walk(node.children, node.id)
      }
    }
    walk(headers, null)
    const hidden = new Set(state.hidden)
    const regionOf = (id: TabularColumnID): number => state.pinnedStart.includes(id) ? 0 : state.pinnedEnd.includes(id) ? 2 : 1
    const region = regionOf(columnID)
    const parent = parents.get(columnID) ?? null
    const siblings = state.order.filter((id) => !hidden.has(id) && regionOf(id) === region && (parents.get(id) ?? null) === parent)
    const anchor = siblings[siblings.length - 1]
    if (anchor === undefined || anchor === columnID) return siblings.includes(columnID)
    target = { after: anchor }
  }
  const moved = moveTabularColumn(state, columnID, target)
  if (!moved.ok) return false
  return headers.length === 0 || headerGroupsHold(moved.value, headers)
}

/** Every visible header group is one interval of the visible order and does not straddle pin regions. */
function headerGroupsHold(state: TabularSnapshot['state']['columnState'], headers: readonly TabularHeaderNode[]): boolean {
  const hidden = new Set(state.hidden)
  const start = new Set(state.pinnedStart)
  const end = new Set(state.pinnedEnd)
  const visible = state.order.filter((id) => !hidden.has(id))
  const ordered = [
    ...visible.filter((id) => start.has(id)),
    ...visible.filter((id) => !start.has(id) && !end.has(id)),
    ...visible.filter((id) => end.has(id)),
  ]
  const indexes = new Map<TabularColumnID, number>()
  for (let index = 0; index < ordered.length; index += 1) indexes.set(ordered[index]!, index)
  const centerStart = visible.filter((id) => start.has(id)).length
  const endStart = ordered.length - visible.filter((id) => end.has(id)).length
  // The pin region of a visible leaf as a bit, so a group's regions are the union of its children's.
  const regionBit = (index: number): number => index < centerStart ? 1 : index < endStart ? 2 : 4
  // Returns the interval of a node's visible leaves, null when it has none, and false when the node breaks the rule.
  const visit = (node: TabularHeaderNode): { start: number; end: number; count: number; regions: number } | null | false => {
    if (node.kind === 'column') {
      const index = indexes.get(node.columnID)
      return index === undefined ? null : { start: index, end: index, count: 1, regions: regionBit(index) }
    }
    let first = Number.MAX_SAFE_INTEGER
    let last = -1
    let count = 0
    let regions = 0
    for (const child of node.children) {
      const interval = visit(child)
      if (interval === false) return false
      if (interval === null) continue
      first = Math.min(first, interval.start)
      last = Math.max(last, interval.end)
      count += interval.count
      regions |= interval.regions
    }
    if (count === 0) return null
    if (last - first + 1 !== count || (regions & (regions - 1)) !== 0) return false
    return { start: first, end: last, count, regions }
  }
  return headers.every((node) => visit(node) !== false)
}

export interface LoadStateAttributes {
  readonly 'data-state': TabularLoadStatus
  readonly 'aria-busy': 'true' | undefined
}

/**
 * The root's load status, and `aria-busy` while rows are on their way: either nothing is shown yet or
 * the shown rows are about to be replaced. Stale rows stay operable, so nothing is made inert.
 */
export function loadStateAttributes(snapshot: TabularSnapshot): LoadStateAttributes {
  const status = getTabularLoadStatus(snapshot)
  return {
    'data-state': status,
    'aria-busy': status === 'loading-initial' || status === 'refetching' ? 'true' : undefined,
  }
}

export type CellStateAttributes = {
  readonly 'data-state': string | undefined
  readonly 'aria-busy': 'true' | undefined
  readonly 'aria-describedby': string | undefined
}

const NO_CELL_STATE: CellStateAttributes = Object.freeze({ 'data-state': undefined, 'aria-busy': undefined, 'aria-describedby': undefined })

/**
 * What a cell shows beyond its value: one `data-state` from the display state, `aria-busy` while its
 * value is on its way, and a link to the host's error description while it failed. Nothing is looked
 * up while no cell has a status, so a table that never reports one pays one comparison per cell.
 */
export function cellStateAttributes(snapshot: TabularSnapshot, cell: TabularCellAddress, errorDescriptionID: string | undefined): CellStateAttributes {
  const state = getTabularCellDisplayState(snapshot, cell)
  if (state === null) return NO_CELL_STATE
  return {
    'data-state': state,
    'aria-busy': state === 'loading' || state === 'saving' ? 'true' : undefined,
    'aria-describedby': (state === 'error' || state === 'save-failed') ? errorDescriptionID : undefined,
  }
}

interface TableCellSpanAttributes {
  readonly colspan: string | undefined
  readonly rowspan: string | undefined
  /** True for a cell a merged cell covers: the table leaves it out. */
  readonly covered: boolean
}

export const NO_TABLE_SPAN: TableCellSpanAttributes = Object.freeze({ colspan: undefined, rowspan: undefined, covered: false })

/** The native `colspan` and `rowspan` of a merged DataTable cell; one comparison while no cell is merged. */
export function tableCellSpanAttributes(spans: TabularSpanProjection, cell: TabularCellAddress): TableCellSpanAttributes {
  const span = getTabularCellSpan(spans, cell)
  if (span === null) return NO_TABLE_SPAN
  if (isTabularCellCovered(span, cell)) return { colspan: undefined, rowspan: undefined, covered: true }
  return {
    colspan: span.columns > 1 ? String(span.columns) : undefined,
    rowspan: span.rows > 1 ? String(span.rows) : undefined,
    covered: false,
  }
}

/** The element id a cell's error description carries; the host renders the element, the cell links to it. */
export function cellErrorElementID(cell: TabularCellAddress, idPrefix = 'sectile-tabular'): string {
  return `${idPrefix}-cell-error-${stableIDElementToken(cell.rowID)}-${stableIDElementToken(cell.columnID)}`
}

/** The element id of a row's detail row, which its disclosure's `aria-controls` names. */
export function detailElementID(rowID: TabularRowID, idPrefix = 'sectile-tabular'): string {
  return `${idPrefix}-detail-${stableIDElementToken(rowID)}`
}

/** A group row's `data-state` and `aria-busy` while its children are on their way or failed to arrive. */
export function groupStateAttributes(statuses: ReadonlyMap<TabularGroupID, TabularGroupStatus> | null, rowID: TabularGroupID): Pick<CellStateAttributes, 'data-state' | 'aria-busy'> {
  const status = statuses?.get(rowID)
  return status === undefined ? NO_CELL_STATE : { 'data-state': status, 'aria-busy': status === 'loading' ? 'true' : undefined }
}

/**
 * Rows whose status map differs between two states. Entry maps of untouched rows are shared, so the
 * comparison is one identity check per row of either map: O(rows with a status), at most twice the
 * ceiling, and nothing when both maps are empty.
 */
export function changedStatusRows(previous: TabularCellStatuses, next: TabularCellStatuses): readonly TabularRowID[] {
  if (previous.count === 0 && next.count === 0) return NO_ROWS
  const changed: TabularRowID[] = []
  for (const [rowID, entries] of previous.rows) if (next.rows.get(rowID) !== entries) changed.push(rowID)
  for (const rowID of next.rows.keys()) if (!previous.rows.has(rowID)) changed.push(rowID)
  return changed
}

/**
 * Rows whose commits differ between two states: a row whose entry map was replaced, and the rows named by a
 * record that was added, answered or removed, because answering a request changes what its cells show without
 * touching their entries. Cost: O(records and rows with a commit), and nothing when both are empty.
 */
export function changedCommitRows(previous: TabularCommits, next: TabularCommits): readonly TabularRowID[] {
  if (previous === next || (previous.cellCount === 0 && next.cellCount === 0)) return NO_ROWS
  const changed = new Set<TabularRowID>()
  for (const [rowID, entries] of previous.rows) if (next.rows.get(rowID) !== entries) changed.add(rowID)
  for (const rowID of next.rows.keys()) if (!previous.rows.has(rowID)) changed.add(rowID)
  for (const [requestID, record] of next.records) {
    if (previous.records.get(requestID) !== record) for (const { cell } of record.changes) changed.add(cell.rowID)
  }
  for (const [requestID, record] of previous.records) {
    if (!next.records.has(requestID)) for (const { cell } of record.changes) changed.add(cell.rowID)
  }
  return [...changed]
}

const NO_ROWS: readonly TabularRowID[] = Object.freeze([])

/** The element id of the message that says why an edit cannot commit, which the editor's `aria-errormessage` names. */
export function editorErrorElementID(cell: TabularCellAddress, idPrefix = 'sectile-tabular'): string {
  return `${idPrefix}-editor-error-${stableIDElementToken(cell.rowID)}-${stableIDElementToken(cell.columnID)}`
}

/** `aria-sort` belongs to the primary header only, as the APG sortable table does. */
export function primarySortDirection(snapshot: TabularSnapshot, columnID: TabularColumnID): string | undefined {
  const primary = snapshot.state.query.sort[0]
  return primary?.columnID === columnID ? primary.direction : undefined
}

export interface SortTriggerAttributes {
  readonly 'data-sort-direction': string | undefined
  readonly 'data-sort-priority': string | undefined
  readonly 'aria-disabled': string | undefined
  readonly 'data-disabled': string | undefined
}

export function sortTriggerAttributes(snapshot: TabularSnapshot, columnID: TabularColumnID): SortTriggerAttributes {
  const sort = snapshot.state.query.sort
  const index = sort.findIndex((entry) => entry.columnID === columnID)
  const disabled = columnLacksCapability(snapshot, columnID, 'sort')
  return {
    'data-sort-direction': sort[index]?.direction,
    // Priority only means something once two or more rules compete.
    'data-sort-priority': index >= 0 && sort.length > 1 ? String(index + 1) : undefined,
    // The trigger stays focusable and describes why it cannot act.
    'aria-disabled': disabled ? 'true' : undefined,
    'data-disabled': disabled ? '' : undefined,
  }
}

export interface GroupTriggerAttributes {
  readonly 'aria-pressed': 'true' | 'false'
  readonly 'data-grouped': '' | undefined
  readonly 'aria-disabled': string | undefined
  readonly 'data-disabled': string | undefined
}

/** A toggle: pressed while the column is one of the query's groups. A column that cannot group says so. */
export function groupTriggerAttributes(snapshot: TabularSnapshot, columnID: TabularColumnID): GroupTriggerAttributes {
  const grouped = snapshot.state.query.groups.some((group) => group.columnID === columnID)
  const disabled = columnLacksCapability(snapshot, columnID, 'group')
  return {
    'aria-pressed': grouped ? 'true' : 'false',
    'data-grouped': grouped ? '' : undefined,
    'aria-disabled': disabled ? 'true' : undefined,
    'data-disabled': disabled ? '' : undefined,
  }
}

/**
 * Header ids are document-wide, so a page with several tables gives each one
 * its own prefix; the default keeps the ids of a single unprefixed table.
 */
export function headerElementID(headerNodeID: TabularHeaderNodeID, idPrefix = 'sectile-tabular'): string {
  return `${idPrefix}-header-${stableIDElementToken(headerNodeID)}`
}
