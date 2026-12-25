import { unwrap } from '../../result.js'
import type { BoundaryPolicy, InteractionIntent, Result, SectileError, StableID } from '../../shared.js'
import type { Sequence } from '../../structures/sequence.js'
import { choiceState, firstUsable, restChoiceCursor, type ChoiceState } from '../state/choice.state.js'
import { createCursorState } from '../state/cursor.state.js'
import { fail, hasCanonicalState, isStableID, ok } from '../kernel/foundation.js'
import { findEligibleFromEdge } from '../kernel/indexed-sequence.js'
import { createMachineUpdate } from '../kernel/machine.js'
import {
  clearEligibleSelection,
  clearSelection,
  createSelectionState,
  selectOne,
  toggleMultipleSelection,
  type SelectionMode,
  type SelectionSnapshotInput,
  type SelectionState,
} from '../state/selection.state.js'

export type ListboxSelectionMode = SelectionMode

export const DEFAULT_LISTBOX_SELECTION_MODE = 'single' as const

export type ListboxEvent<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'toggle'
  | 'activate'
  | 'clear'
  /** The focus left the list. A single choice then puts its cursor back on the chosen item. */
  | 'leave'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'toggle'; readonly id: ID }
  | { readonly type: 'activate'; readonly id: ID }

export type ListboxCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'activate'; readonly id: ID }

export type ListboxState<ID extends StableID = StableID> = ChoiceState<ID>

export interface ListboxStateInput<ID extends StableID = StableID>
  extends SelectionSnapshotInput<ID> {
  readonly current?: ID | null
}

export interface ListboxPolicies<ID extends StableID = StableID> {
  readonly selectionMode?: SelectionMode
  /**
   * Whether a person may take back the last chosen item. A list of several choices allows it unless
   * this is `false`, and a single choice only when this is `true`.
   */
  readonly deselectable?: boolean
  /**
   * Whether `activate` also toggles the item in a list of several choices. Set `false` for items with
   * an action of their own: `activate` then only reports the item. Defaults to `true`.
   */
  readonly selectOnActivate?: boolean
  readonly eligible?: (id: ID) => boolean
  readonly selectionFollowsFocus?: boolean
  readonly boundary?: BoundaryPolicy
  readonly maxScan?: number
}

export interface ListboxUpdate<ID extends StableID = StableID> {
  readonly state: ListboxState<ID>
  readonly commands: readonly ListboxCommand<ID>[]
}

export function createListboxState<ID extends StableID>(
  domain: Sequence<ID>,
  input: ListboxStateInput<ID> = {},
  selectionMode: SelectionMode = DEFAULT_LISTBOX_SELECTION_MODE,
): ListboxState<ID> {
  return unwrap(tryCreateListboxState(domain, input, selectionMode))
}

export function tryCreateListboxState<ID extends StableID>(
  domain: Sequence<ID>,
  input: ListboxStateInput<ID> = {},
  selectionMode: SelectionMode = DEFAULT_LISTBOX_SELECTION_MODE,
): Result<ListboxState<ID>> {
  const current = input.current ?? null
  if (current !== null && !domain.contains(current)) {
    return fail(
      'construction',
      'listbox-cursor-outside-domain',
      'Listbox cursor must exist in the sequence domain.',
      { current },
    )
  }
  const selection = createSelectionState(domain, selectionMode, input)
  if (!selection.ok) return selection
  return ok(choiceState(domain, createCursorState(current), selection.value))
}

/** Whether an event only moves in the list or may change what is chosen. */
export function listboxIntent<ID extends StableID>(
  event: ListboxEvent<ID>,
  policies: Pick<ListboxPolicies<ID>, 'selectionMode' | 'selectOnActivate'> = {},
): InteractionIntent {
  const type = typeof event === 'object' ? event.type : event
  if (type === 'activate') {
    return policies.selectionMode === 'multiple' && policies.selectOnActivate === false ? 'navigate' : 'mutate'
  }
  return type === 'toggle' || type === 'clear' ? 'mutate' : 'navigate'
}

export function applyListboxEvent<ID extends StableID>(
  domain: Sequence<ID>,
  state: ListboxState<ID>,
  event: ListboxEvent<ID>,
  policies: ListboxPolicies<ID> = {},
): Result<ListboxUpdate<ID>> {
  const stateError = hasCanonicalState(domain, state)
    ? null
    : validateListboxState(domain, state)
  if (stateError !== null) return { ok: false, error: stateError }
  if (!isListboxEvent(event)) {
    return fail(
      'transition-rejection',
      'invalid-listbox-event',
      'Listbox event must be next, previous, first, last, toggle, activate, clear, or leave.',
      { event },
    )
  }
  const boundary = policies.boundary ?? 'stop'
  if (boundary !== 'stop' && boundary !== 'wrap') {
    return fail(
      'transition-rejection',
      'invalid-listbox-boundary',
      'Listbox boundary must be stop or wrap.',
      { boundary },
    )
  }
  const selectionFollowsFocus = policies.selectionFollowsFocus ?? false
  if (typeof selectionFollowsFocus !== 'boolean') {
    return fail(
      'transition-rejection',
      'invalid-selection-follows-focus',
      'selectionFollowsFocus must be boolean.',
      { selectionFollowsFocus },
    )
  }
  const deselectable = policies.deselectable ?? policies.selectionMode === 'multiple'
  if (typeof deselectable !== 'boolean') {
    return fail(
      'transition-rejection',
      'invalid-deselectable-policy',
      'deselectable must be boolean.',
      { deselectable },
    )
  }
  if (policies.eligible !== undefined && typeof policies.eligible !== 'function') {
    return fail(
      'transition-rejection',
      'invalid-eligibility-policy',
      'Listbox eligibility policy must be a function.',
    )
  }
  const selectionMode = policies.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE
  if (selectionMode !== 'single' && selectionMode !== 'multiple') {
    return fail(
      'transition-rejection',
      'invalid-selection-mode',
      'Listbox selection mode must be single or multiple.',
      { selectionMode },
    )
  }
  if (selectionMode === 'single' && state.selection.size > 1) {
    return fail(
      'transition-rejection',
      'invalid-selection-cardinality',
      'Single-selection listbox state permits at most one selected identity.',
      { selectedCount: state.selection.size },
    )
  }

  switch (event) {
    case 'next':
    case 'previous':
    case 'first':
    case 'last':
      return moveListbox(domain, state, event, boundary, policies)
    case 'clear':
      return createMachineUpdate(placeListbox(domain, state, state.cursor.current,
        selectionMode === 'multiple'
          ? clearEligibleSelection(state.selection, domain, policies.eligible)
          : clearSelection(state.selection)))
    case 'leave':
      return createMachineUpdate(selectionMode === 'multiple'
        ? state
        : restChoiceCursor(domain, state, policies.eligible))
  }

  const type = typeof event === 'object' ? event.type : event
  const id = typeof event === 'object' ? event.id : state.cursor.current
  if (id === null) return noCursor()
  if (!domain.contains(id) || policies.eligible?.(id) === false) {
    return fail(
      'transition-rejection',
      'listbox-target-unavailable',
      'Listbox events require an eligible identity in the domain.',
      { id },
    )
  }
  const commands: ListboxCommand<ID>[] = typeof event === 'object' ? [{ type: 'focus', id }] : []
  // A single choice has no range, so to choose the chosen item again changes nothing.
  const only = (): SelectionState<ID> => selectionMode === 'single' && state.selection.has(id)
    ? state.selection
    : selectOne(state.selection, id, domain)
  switch (type) {
    case 'focus':
      return createMachineUpdate(placeListbox(domain, state, id,
        selectionFollowsFocus ? only() : state.selection), commands)
    case 'toggle':
      return createMachineUpdate(placeListbox(domain, state, id, selectionMode === 'single'
        ? deselectable && state.selection.has(id) ? clearSelection(state.selection) : only()
        : toggleSeveral(domain, state, id, deselectable)), commands)
    case 'activate': {
      commands.push({ type: 'activate', id })
      if (selectionMode === 'single') {
        return createMachineUpdate(placeListbox(domain, state, id, only()), commands)
      }
      // While the choice follows the cursor the current item is chosen already, so Enter only adds.
      const keep = policies.selectOnActivate === false || (selectionFollowsFocus && state.selection.has(id))
      return createMachineUpdate(placeListbox(domain, state, id,
        keep ? state.selection : toggleSeveral(domain, state, id, deselectable)), commands)
    }
  }
}

export interface ListboxTypeaheadOptions<ID extends StableID = StableID> {
  readonly textValue: (id: ID) => string
  readonly eligible?: (id: ID) => boolean
  readonly normalize?: (text: string) => string
  readonly maxScan?: number
}

export function findListboxTypeaheadMatch<ID extends StableID>(
  domain: Sequence<ID>,
  current: ID | null,
  query: string,
  options: ListboxTypeaheadOptions<ID>,
): Result<ID | null> {
  if (typeof query !== 'string' || query.length === 0) return ok(null)
  if (typeof options.textValue !== 'function') {
    return fail('transition-rejection', 'invalid-typeahead-text-value',
      'Listbox typeahead requires a textValue function.')
  }
  if (options.eligible !== undefined && typeof options.eligible !== 'function') {
    return fail('transition-rejection', 'invalid-eligibility-policy',
      'Listbox typeahead eligibility must be a function.')
  }
  if (options.normalize !== undefined && typeof options.normalize !== 'function') {
    return fail('transition-rejection', 'invalid-typeahead-normalizer',
      'Listbox typeahead normalize must be a function.')
  }
  if (options.maxScan !== undefined
    && (!Number.isSafeInteger(options.maxScan) || options.maxScan < 0)) {
    return fail('resource-rejection', 'invalid-scan-ceiling',
      'Listbox typeahead maxScan must be a non-negative safe integer.')
  }
  if (current !== null && !domain.contains(current)) {
    return fail('transition-rejection', 'listbox-cursor-outside-domain',
      'Listbox typeahead cursor must exist in the sequence domain.', { current })
  }
  const normalize = options.normalize ?? ((text: string) => text.toLowerCase())
  const needle = normalize(query)
  if (needle.length === 0 || domain.size === 0) return ok(null)
  const eligible = options.eligible ?? (() => true)
  const maxScan = options.maxScan ?? Number.MAX_SAFE_INTEGER
  // One character moves on to the next match; a longer query keeps the current item while it still matches.
  const step = query.length > ((query.codePointAt(0) as number) > 0xffff ? 2 : 1) ? 0 : 1
  const start = current === null ? 0 : ((domain.indexOf(current) as number) + step) % domain.size
  let scanned = 0
  for (let offset = 0; offset < domain.size; offset += 1) {
    if (scanned === maxScan) {
      return fail('resource-rejection', 'scan-ceiling-reached',
        'Listbox typeahead reached maxScan before its result was determined.', { maxScan })
    }
    const id = domain.at((start + offset) % domain.size)
    scanned += 1
    if (id !== null && eligible(id) && normalize(options.textValue(id)).startsWith(needle)) {
      return ok(id)
    }
  }
  return ok(null)
}

function moveListbox<ID extends StableID>(
  domain: Sequence<ID>,
  state: ListboxState<ID>,
  event: 'next' | 'previous' | 'first' | 'last',
  boundary: BoundaryPolicy,
  policies: ListboxPolicies<ID>,
): Result<ListboxUpdate<ID>> {
  const direction = event === 'next' || event === 'first' ? 1 : -1
  const eligible = policies.eligible ?? (() => true)
  const edge = event === 'first' || event === 'last'
  const current = state.cursor.current
  // A list without a cursor shows none, so the first move enters at a chosen item instead of leaving it.
  let target = edge || current !== null
    ? null
    : firstUsable(domain, state.selection.selected, policies.eligible)
  if (edge || (current === null && target === null)) {
    const found = findEligibleFromEdge(domain, direction, {
      eligible,
      ...(policies.maxScan === undefined ? {} : { maxScan: policies.maxScan }),
    })
    if (!found.ok) return found
    target = found.value
  } else if (current !== null) {
    const movement = domain.move(current, direction, boundary, {
      eligible,
      ...(policies.maxScan === undefined ? {} : { maxScan: policies.maxScan }),
    })
    if (movement.kind === 'resource-rejected') return { ok: false, error: movement.error }
    target = movement.kind === 'found' ? movement.id : null
  }
  if (target === null) return createMachineUpdate(state)
  return createMachineUpdate(
    placeListbox(domain, state, target, policies.selectionFollowsFocus === true
      ? selectOne(state.selection, target, domain)
      : state.selection),
    [{ type: 'focus', id: target }],
  )
}

function placeListbox<ID extends StableID>(
  domain: Sequence<ID>,
  state: ListboxState<ID>,
  current: ID | null,
  selection: SelectionState<ID>,
): ListboxState<ID> {
  if (current === state.cursor.current) {
    return selection === state.selection ? state : choiceState(domain, state.cursor, selection)
  }
  return choiceState(domain, createCursorState(current), selection)
}

function toggleSeveral<ID extends StableID>(
  domain: Sequence<ID>,
  state: ListboxState<ID>,
  id: ID,
  deselectable: boolean,
): SelectionState<ID> {
  return !deselectable && state.selection.size === 1 && state.selection.has(id)
    ? state.selection
    : toggleMultipleSelection(state.selection, id, domain)
}

function validateListboxState<ID extends StableID>(
  domain: Sequence<ID>,
  state: ListboxState<ID>,
): SectileError | null {
  if (state.cursor.current !== null && !domain.contains(state.cursor.current)) {
    return {
      class: 'transition-rejection',
      code: 'listbox-cursor-outside-domain',
      message: 'Listbox cursor must exist in the sequence domain.',
      details: { current: state.cursor.current },
    }
  }
  const unique = new Set(state.selection.selected)
  if (unique.size !== state.selection.selected.length || state.selection.size !== unique.size) {
    return {
      class: 'transition-rejection',
      code: 'invalid-listbox-selection',
      message: 'Listbox selection must contain unique identities with a matching size.',
    }
  }
  let previousIndex = -1
  for (const id of unique) {
    const index = domain.indexOf(id)
    if (index === null) {
      return {
        class: 'transition-rejection',
        code: 'listbox-selection-outside-domain',
        message: 'Listbox selection identities must exist in the sequence domain.',
        details: { id },
      }
    }
    if (index <= previousIndex || !state.selection.has(id)) {
      return {
        class: 'transition-rejection',
        code: 'invalid-listbox-selection',
        message: 'Listbox selection observations must match canonical sequence order.',
      }
    }
    previousIndex = index
  }
  for (const id of domain.ids) {
    if (state.selection.has(id) !== unique.has(id)) {
      return {
        class: 'transition-rejection',
        code: 'invalid-listbox-selection',
        message: 'Listbox selection membership observations must agree.',
      }
    }
  }
  if (state.selection.anchor !== null && !domain.contains(state.selection.anchor)) {
    return {
      class: 'transition-rejection',
      code: 'listbox-anchor-outside-domain',
      message: 'Listbox selection anchor must exist in the sequence domain.',
      details: { anchor: state.selection.anchor },
    }
  }
  return null
}

function noCursor<ID extends StableID>(): Result<ListboxUpdate<ID>> {
  return fail(
    'transition-rejection',
    'no-cursor',
    'Listbox toggle and activate require a current cursor.',
  )
}

function isListboxEvent<ID extends StableID>(value: unknown): value is ListboxEvent<ID> {
  return typeof value === 'string' ? (
    value === 'next' ||
    value === 'previous' ||
    value === 'first' ||
    value === 'last' ||
    value === 'toggle' ||
    value === 'activate' ||
    value === 'clear' ||
    value === 'leave'
  ) : typeof value === 'object' && value !== null
    && 'type' in value && 'id' in value
    && (value.type === 'focus' || value.type === 'toggle' || value.type === 'activate')
    && isStableID(value.id)
}
