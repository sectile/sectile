import type { TabularQueryValue } from '@sectile/tabular'
import type { ColumnFilterController } from '@sectile/vue/data-table'
import { onScopeDispose } from 'vue'

/** The controller a filter control or the filter summary reads and writes: a Table, Grid or TreeGrid controller. */
export type TabularFilterController = ColumnFilterController

export type TabularFilterKind = 'text' | 'choice' | 'multiple' | 'number' | 'date' | 'toggle'

export interface TabularFilterOption {
  readonly value: string
  readonly label: string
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
