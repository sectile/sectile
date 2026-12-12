import type {
  TabularSnapshot,
  TabularView,
  TabularColumnCapability,
  TabularColumnDefinition,
  TabularColumnID,
  TabularGroupID,
  TabularHeaderNodeID,
  TabularLoadStatus,
} from '@sectile/tabular'
import { getTabularHeaderRowCount, getTabularLoadStatus, getTabularRowTotal, projectTabularHeaders } from '@sectile/tabular/model'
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
 * `aria-rowcount`: header rows plus the row total, or -1 while the source reports no total, which
 * WAI-ARIA requires. Absent before any view, because nothing is rendered yet.
 */
export function rowCountAttribute(snapshot: TabularSnapshot): string | undefined {
  const view = currentView(snapshot)
  if (view === null) return undefined
  const total = getTabularRowTotal(view)
  return total < 0 ? '-1' : String(headerRowCount(snapshot) + total)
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

/** The accepted view's definition of one column, indexed once per immutable schema. */
function columnDefinition(snapshot: TabularSnapshot, columnID: TabularColumnID): TabularColumnDefinition | undefined {
  const schema = currentView(snapshot)?.columnSchema
  if (schema === undefined) return undefined
  let index = columnIndexes.get(schema)
  if (index === undefined) {
    index = new Map(schema.columns.map((column) => [column.id, column]))
    columnIndexes.set(schema, index)
  }
  return index.get(columnID)
}

/** Whether the accepted schema grants the column this capability; absent capabilities mean none. */
export function columnHasCapability(snapshot: TabularSnapshot, columnID: TabularColumnID, capability: TabularColumnCapability): boolean {
  return columnDefinition(snapshot, columnID)?.capabilities?.includes(capability) === true
}

/** Whether an accepted schema exists and withholds the capability; before any view the answer is unknown, not no. */
export function columnLacksCapability(snapshot: TabularSnapshot, columnID: TabularColumnID, capability: TabularColumnCapability): boolean {
  return currentView(snapshot) !== null && !columnHasCapability(snapshot, columnID, capability)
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

/**
 * Header ids are document-wide, so a page with several tables gives each one
 * its own prefix; the default keeps the ids of a single unprefixed table.
 */
export function headerElementID(headerNodeID: TabularHeaderNodeID, idPrefix = 'sectile-tabular'): string {
  return `${idPrefix}-header-${stableIDElementToken(headerNodeID)}`
}
