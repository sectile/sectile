import type {
  TabularSnapshot,
  TabularView,
  TabularColumnID,
  TabularGroupID,
  TabularHeaderNodeID,
} from '@sectile/tabular';
import { projectTabularHeaders } from '@sectile/tabular/model';
import type {
  TabularHeaderMetrics,
  TabularDOMHeaderReference,
  ResolvedTabularHeaderReference,
} from './tabular.contracts.js';
import {
  stableIDElementToken,
} from '../identity.js';

export function currentView(snapshot: TabularSnapshot): TabularView | null {
  return snapshot.state.acceptedViewState.kind === 'none' ? null : snapshot.state.acceptedViewState.view;
}

export function orderedColumnIDs(snapshot: TabularSnapshot): readonly TabularColumnID[] {
  const state = snapshot.state.columnState;
  const hidden = new Set(state.hidden);
  const start = new Set(state.pinnedStart);
  const end = new Set(state.pinnedEnd);
  const visible = state.order.filter((id) => !hidden.has(id));
  return Object.freeze([
    ...visible.filter((id) => start.has(id)),
    ...visible.filter((id) => !start.has(id) && !end.has(id)),
    ...visible.filter((id) => end.has(id)),
  ]);
}

export function headerMetrics(snapshot: TabularSnapshot): readonly TabularHeaderMetrics[] {
  const columns = orderedColumnIDs(snapshot);
  const columnIndexes = new Map<TabularColumnID, number>();
  for (let index = 0; index < columns.length; index += 1) columnIndexes.set(columns[index]!, index + 1);
  return headerMetricsFromColumnIndexes(snapshot, columnIndexes);
}

export function headerMetricsFromColumnIndexes(
  snapshot: TabularSnapshot,
  columnIndexes: ReadonlyMap<TabularColumnID, number>,
): readonly TabularHeaderMetrics[] {
  const view = currentView(snapshot);
  return projectTabularHeaders(view?.columnSchema ?? { columns: [], headers: [] }, columnIndexes);
}

interface HeaderMetricIndex {
  readonly schema: TabularView['columnSchema'] | null;
  readonly byNodeID: ReadonlyMap<TabularHeaderNodeID, TabularHeaderMetrics>;
  readonly byColumnID: ReadonlyMap<TabularColumnID, TabularHeaderMetrics>;
}

// Column state and schema are immutable owners; one index per pair keeps header
// resolution O(1) after one O(columns + header nodes) build.
const headerMetricIndexes = new WeakMap<TabularSnapshot['state']['columnState'], HeaderMetricIndex>();

function headerMetricIndex(snapshot: TabularSnapshot): HeaderMetricIndex {
  const schema = currentView(snapshot)?.columnSchema ?? null;
  const retained = headerMetricIndexes.get(snapshot.state.columnState);
  if (retained !== undefined && retained.schema === schema) return retained;
  const byNodeID = new Map<TabularHeaderNodeID, TabularHeaderMetrics>();
  const byColumnID = new Map<TabularColumnID, TabularHeaderMetrics>();
  for (const metric of headerMetrics(snapshot)) {
    if (!byNodeID.has(metric.headerNodeID)) byNodeID.set(metric.headerNodeID, metric);
    if (metric.columnID !== null && !byColumnID.has(metric.columnID)) byColumnID.set(metric.columnID, metric);
  }
  const index = Object.freeze({ schema, byNodeID, byColumnID });
  headerMetricIndexes.set(snapshot.state.columnState, index);
  return index;
}

export function resolveHeaderReference(
  snapshot: TabularSnapshot,
  reference: TabularDOMHeaderReference,
): ResolvedTabularHeaderReference {
  const metrics = headerMetricIndex(snapshot);
  const metric = reference.columnID === undefined
    ? metrics.byNodeID.get(reference.headerNodeID)
    : metrics.byColumnID.get(reference.columnID);
  const fallback = reference.columnID === undefined ? reference.headerNodeID : reference.columnID;
  return Object.freeze({
    headerNodeID: metric?.headerNodeID ?? fallback,
    metric,
  });
}

const expandedGroupSets = new WeakMap<readonly TabularGroupID[], ReadonlySet<TabularGroupID>>();

/** Membership set for one immutable expansion array, built once per array. */
export function expandedGroupIDs(ids: readonly TabularGroupID[]): ReadonlySet<TabularGroupID> {
  let expanded = expandedGroupSets.get(ids);
  if (expanded === undefined) {
    expanded = new Set(ids);
    expandedGroupSets.set(ids, expanded);
  }
  return expanded;
}

export function sortTriggerAttributes(snapshot: TabularSnapshot, columnID: TabularColumnID): { 'aria-pressed': string } {
  const direction = snapshot.state.query.sort.find((entry) => entry.columnID === columnID)?.direction;
  return { 'aria-pressed': String(direction !== undefined) };
}

/**
 * Header ids are document-wide, so a page with several tables gives each one
 * its own prefix; the default keeps the ids of a single unprefixed table.
 */
export function headerElementID(headerNodeID: TabularHeaderNodeID, idPrefix = 'sectile-tabular'): string {
  return `${idPrefix}-header-${stableIDElementToken(headerNodeID)}`;
}
