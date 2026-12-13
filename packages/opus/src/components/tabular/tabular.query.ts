import type { TabularColumnState, TabularQueryValue } from '@sectile/tabular'
import type { ColumnFilterController } from '@sectile/vue/data-table'
import { onScopeDispose } from 'vue'

/** The controller a filter control or the filter summary reads and writes: a Table, Grid or TreeGrid controller. */
export type TabularFilterController = ColumnFilterController

export type TabularFilterKind = 'text' | 'choice' | 'multiple' | 'number' | 'date' | 'toggle'

export interface TabularFilterOption {
  readonly value: string
  readonly label: string
}

const filterButtons = new WeakMap<TabularFilterController, Set<HTMLElement>>()

/** Records the button that opens a column's filter for its controller, in mount order, until the returned function runs. */
export function registerFilterButton(controller: TabularFilterController, button: HTMLElement): () => void {
  const buttons = filterButtons.get(controller) ?? new Set<HTMLElement>()
  filterButtons.set(controller, buttons.add(button))
  return () => { buttons.delete(button) }
}

/** The filter buttons of one controller's table, so the summary returns focus to its own table and no other. */
export function filterButtonsOf(controller: TabularFilterController): readonly HTMLElement[] {
  return [...filterButtons.get(controller) ?? []]
}

/** The predicate a default control writes when the caller names none. */
export const defaultFilterPredicate: Readonly<Record<TabularFilterKind, string>> = Object.freeze({
  text: 'contains',
  choice: 'equals',
  multiple: 'one-of',
  number: 'between',
  date: 'between',
  toggle: 'equals',
})

/** The enabled filter descriptors of a snapshot, whichever profile it came from. */
export interface ActiveFilter {
  readonly id: string
  readonly columnID: string | null
  readonly predicate: string
  readonly value: TabularQueryValue
}

export function readFilters(snapshot: unknown): readonly ActiveFilter[] {
  const profile = snapshot as { readonly state?: { readonly query?: { readonly filters?: readonly ActiveFilter[] } }; readonly tabular?: unknown }
  const state = profile.tabular === undefined ? profile.state : (profile.tabular as typeof profile).state
  return state?.query?.filters?.filter(filter => (filter as { readonly enabled?: boolean }).enabled !== false) ?? []
}

export interface SortRule {
  readonly id: string
  readonly columnID: string
  readonly direction: 'ascending' | 'descending'
  readonly comparator: string
}

/** The sort rules of a snapshot in priority order, whichever profile it came from. */
export function readSort(snapshot: unknown): readonly SortRule[] {
  const profile = snapshot as { readonly state?: { readonly query?: { readonly sort?: readonly SortRule[] } }; readonly tabular?: unknown } | null | undefined
  const state = profile?.tabular === undefined ? profile?.state : (profile.tabular as typeof profile).state
  return state?.query?.sort ?? []
}

/**
 * Whether a column's sort cycle can end without a rule, from its definition in the accepted view of a snapshot,
 * whichever profile it came from. A column the view does not describe yet counts as removable.
 */
export function readSortRemovable(snapshot: unknown, columnID: string): boolean {
  type Definition = { readonly id: string; readonly sortRemovable?: boolean }
  type State = { readonly acceptedViewState?: { readonly view?: { readonly columnSchema?: { readonly columns?: readonly Definition[] } } } }
  const profile = snapshot as { readonly state?: State; readonly tabular?: unknown } | null | undefined
  const state = profile?.tabular === undefined ? profile?.state : (profile.tabular as typeof profile).state
  return state?.acceptedViewState?.view?.columnSchema?.columns?.find(column => column.id === columnID)?.sortRemovable !== false
}

/**
 * The column state of a snapshot, whichever profile it came from. It is the object Tabular produced, which carries the
 * header groups `canMoveTabularColumn` judges a move against, so it is read and passed on without a copy.
 */
export function readColumnState(snapshot: unknown): TabularColumnState | undefined {
  const profile = snapshot as { readonly state?: { readonly columnState?: TabularColumnState }; readonly tabular?: unknown } | null | undefined
  const state = profile?.tabular === undefined ? profile?.state : (profile.tabular as typeof profile).state
  return state?.columnState
}

/** A Table, Grid or TreeGrid controller as the column and expansion controls read it. */
export interface TabularProjectionController {
  readonly snapshot?: { readonly value: unknown }
  getProjection?(): unknown
  dispatch(event: never): unknown
}

export interface ProjectionFacts {
  /** The visible columns in display order. */
  readonly columns: readonly string[]
  /** The group rows and leaf rows that are loaded now. */
  readonly groups: readonly string[]
  readonly leaves: readonly string[]
  /** The groups and the leaf details that are open. */
  readonly expansion: readonly string[]
  readonly detailExpansion: readonly string[]
}

const NO_FACTS: ProjectionFacts = Object.freeze({ columns: [], groups: [], leaves: [], expansion: [], detailExpansion: [] })

/** The column a local table or grid adds to hold its selection controls; it carries no data and always leads the table. */
export const SELECTION_COLUMN = '$select'

/** The visible columns of each pin region in the order Tabular displays them. */
export interface ColumnPartitions {
  readonly start: readonly string[]
  readonly center: readonly string[]
  readonly end: readonly string[]
}

const NO_PARTITIONS: ColumnPartitions = Object.freeze({ start: [], center: [], end: [] })

/**
 * The column partitions Tabular projects, whichever profile the controller came from. They are the one answer to
 * which columns are visible and in what order, so a control reads them instead of working it out from the column
 * state. Calling it inside a computed tracks the snapshot, so the result follows the controller.
 */
export function readColumnPartitions(controller: TabularProjectionController): ColumnPartitions {
  void controller.snapshot?.value
  return (controller.getProjection?.() as { readonly columns?: ColumnPartitions } | undefined)?.columns ?? NO_PARTITIONS
}

/**
 * Reads the projection of a controller, which is the same shape for every profile. Calling it inside a computed
 * tracks the snapshot, so the result follows the controller.
 */
export function readProjection(controller: TabularProjectionController): ProjectionFacts {
  void controller.snapshot?.value
  type Row = { readonly kind: string; readonly id?: string }
  const projection = controller.getProjection?.() as {
    // A Table projects its rows as they are; a Grid or TreeGrid wraps each one with its place in the grid.
    readonly rows?: readonly (Row | { readonly row: Row })[]
    readonly columns?: ColumnPartitions
    // A TreeGrid names the open groups in an object.
    readonly expansion?: readonly string[] | { readonly expandedRowIDs: readonly string[] }
    readonly detailExpansion?: readonly string[]
  } | undefined
  if (projection === undefined) return NO_FACTS
  const groups: string[] = []
  const leaves: string[] = []
  for (const entry of projection.rows ?? []) {
    const row = 'row' in entry ? entry.row : entry
    if (row.id === undefined) continue
    if (row.kind === 'group') groups.push(row.id)
    else if (row.kind === 'leaf') leaves.push(row.id)
  }
  const { start = [], center = [], end = [] } = projection.columns ?? {}
  const expansion = projection.expansion
  return {
    columns: [...start, ...center, ...end], groups, leaves,
    expansion: expansion === undefined ? [] : Array.isArray(expansion) ? expansion : (expansion as { readonly expandedRowIDs: readonly string[] }).expandedRowIDs,
    detailExpansion: projection.detailExpansion ?? [],
  }
}

/**
 * One trailing write for a value that changes with every key. The pending value is written once, after `delay`
 * ms without a newer one, when `flush` is called, or when the owner scope is disposed, so a closed popover never
 * loses what was typed. It holds at most one timer, and none after the scope is disposed.
 */
export function useDebouncedWrite<Value>(write: (value: Value) => void, delay: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: { readonly value: Value } | undefined
  function flush() {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    const next = pending
    pending = undefined
    if (next !== undefined) write(next.value)
  }
  function push(value: Value) {
    pending = { value }
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(flush, delay)
  }
  onScopeDispose(flush)
  return { push, flush, isPending: () => pending !== undefined }
}
