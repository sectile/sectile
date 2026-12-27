import { unwrap } from '../../result.js'
import type { BoundaryPolicy, ErrorClass, InteractionIntent, Result, StableID } from '../../shared.js'
import { tryCreateSequence, type Sequence } from '../../structures/sequence.js'
import {
  applyTextEvent,
  isWellFormedPlainText,
  normalizeTextEditingState,
  sameTextEditingState,
  tryCreateTextEditingState,
  type TextEditingState,
  type TextEvent,
} from '../editing/text.editing.js'
import { asTransitionRejection, bindCanonicalState, canonicalOwner, fail, hasCanonicalState, isStableID, ok } from '../kernel/foundation.js'
import { findEligibleFromEdge, movementTarget } from '../kernel/indexed-sequence.js'
import { createMachineUpdate } from '../kernel/machine.js'
import { createCursorState, type CursorState } from '../state/cursor.state.js'

export interface ComboboxItem<ID extends StableID = StableID> {
  readonly id: ID
  readonly label: string
}

/** The candidates that a person can choose from now. The value of the combobox need not be one of them. */
export interface ComboboxItems<ID extends StableID = StableID> {
  readonly ids: Sequence<ID>
  readonly labels: ReadonlyMap<ID, string>
}

export interface ComboboxState<ID extends StableID = StableID> {
  readonly text: TextEditingState
  /**
   * What the candidates are searched for. It is the text once a person has typed it, and empty when they have emptied
   * the text. Null while the text only names the value, so that nothing is searched and every candidate shows.
   */
  readonly query: string | null
  readonly popupOpen: boolean
  readonly cursor: CursorState<ID>
  /**
   * What a person or the owner has chosen. It stays when the candidates no longer hold it, and goes when a person
   * empties the text.
   */
  readonly value: ID | null
}

export interface ComboboxStateInput<ID extends StableID = StableID> {
  readonly value?: ID | null
  /** The text. Defaults to the label of the value. Give either this or `text`. */
  readonly inputValue?: string
  readonly text?: TextEditingState
  /** Defaults to null for a text that names the value, and to the text for any other. */
  readonly query?: string | null
  readonly popupOpen?: boolean
  /** The candidate where the person is. In a closed popup it waits for the opening. */
  readonly current?: ID | null
}

export type ComboboxEvent<ID extends StableID = StableID> =
  | 'open'
  | 'close'
  | 'toggle'
  | 'next'
  | 'previous'
  /** Takes the current candidate. */
  | 'accept'
  /** Gives up the value and empties the text, whichever of them is there. */
  | 'clear'
  | { readonly type: 'accept'; readonly id: ID }
  | { readonly type: 'text'; readonly event: TextEvent }

export type ComboboxCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'accept'; readonly id: ID }
  | { readonly type: 'close-popup' }

export interface ComboboxPolicies<ID extends StableID = StableID> {
  /** Whether a candidate answers the query. Leave it out when the owner brings the candidates for each query. */
  readonly matches?: (label: string, query: string, id: ID) => boolean
  /** Whether a candidate can be chosen, whatever is searched. */
  readonly eligible?: (id: ID) => boolean
  readonly boundary?: BoundaryPolicy
}

export interface ComboboxUpdate<ID extends StableID = StableID> {
  readonly state: ComboboxState<ID>
  readonly commands: readonly ComboboxCommand<ID>[]
}

/** What the owner of a combobox gives. A part that is left out follows the rule of the combobox. */
export interface ComboboxOwnerInput<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly text?: TextEditingState
  /** What a given text is searched for, when that is known. Defaults as in {@link ComboboxStateInput}. */
  readonly query?: string | null
  readonly popupOpen?: boolean
  readonly current?: ID | null
}

/** The parts that the owner holds, so a proposal cannot change them. */
export interface ComboboxControlledParts {
  readonly value?: boolean
  readonly text?: boolean
  readonly popupOpen?: boolean
  readonly current?: boolean
}

const NO_CURSOR: CursorState<never> = createCursorState<never>(null)

export function createComboboxItems<ID extends StableID>(items: readonly ComboboxItem<ID>[]): ComboboxItems<ID> {
  return unwrap(tryCreateComboboxItems(items))
}

/** Checks the candidates and their labels once, so that no event has to do it again. */
export function tryCreateComboboxItems<ID extends StableID>(items: readonly ComboboxItem<ID>[]): Result<ComboboxItems<ID>> {
  const ids = tryCreateSequence(items.map(({ id }) => id))
  if (!ids.ok) return ids
  const labels = new Map<ID, string>()
  for (const { id, label } of items) {
    if (!isWellFormedPlainText(label)) {
      return fail('construction', 'invalid-candidate-label', 'Combobox candidate label must be well-formed plain text.', { id })
    }
    labels.set(id, label)
  }
  return ok(Object.freeze({ ids: ids.value, labels }))
}

export function createComboboxState<ID extends StableID>(
  items: ComboboxItems<ID>,
  input: ComboboxStateInput<NoInfer<ID>> = {},
  policies: ComboboxPolicies<NoInfer<ID>> = {},
): ComboboxState<ID> {
  return unwrap(tryCreateComboboxState(items, input, policies))
}

/** A popup that starts open is entered as any other opening is, unless the input names a cursor. */
export function tryCreateComboboxState<ID extends StableID>(
  items: ComboboxItems<ID>,
  input: ComboboxStateInput<NoInfer<ID>> = {},
  policies: ComboboxPolicies<NoInfer<ID>> = {},
): Result<ComboboxState<ID>> {
  const { value = null, popupOpen = false } = input
  const valid = checkOwnerParts({ value, popupOpen, query: input.query }) ?? checkPolicies(policies, 'construction')
  if (valid !== null) return valid
  const label = labelOf(items, value)
  const text = initialText(input, label)
  if (!text.ok) return text
  const query = input.query === undefined ? queryOf(label, committedText(text.value)) : input.query
  const current = input.current === undefined
    ? popupOpen ? entry(items, { value, query }, policies) : ok(null)
    : givenCursor(items, input.current)
  return current.ok
    ? ok(comboboxState(items, { text: text.value, query, popupOpen, cursor: createCursorState(current.value), value }))
    : current
}

/**
 * Applies what a person does.
 *
 * Typing opens the popup and searches for the text. The first candidate that matches becomes the current one. Without
 * `matches` the owner brings the candidates, so none is current until they have come. A person who empties the text gives
 * up the value with it. A closed popup opens on the candidate that waits there, or on the value. An arrow key opens it on
 * the first or last candidate without either, and moves only once a candidate is current. A candidate can be taken while
 * the popup is open and as long as it matches. The text then names the value, and nothing is searched any more. Clearing
 * leaves the popup as it is.
 */
export function applyComboboxEvent<ID extends StableID>(
  items: ComboboxItems<ID>,
  accepted: ComboboxState<NoInfer<ID>>,
  event: ComboboxEvent<NoInfer<ID>>,
  policies: ComboboxPolicies<NoInfer<ID>> = {},
): Result<ComboboxUpdate<ID>> {
  const invalid = checkPolicies(policies, 'transition-rejection')
  if (invalid !== null) return invalid
  const known = knownState(items, accepted, 'transition-rejection')
  if (!known.ok) return known
  const state = known.value
  if (typeof event === 'object' && event !== null) {
    if (event.type === 'text') return edit(items, state, event.event, policies)
    if (event.type === 'accept') return accept(items, state, event.id, policies)
  }
  switch (event) {
    case 'open': return state.popupOpen ? createMachineUpdate(state) : open(items, state, policies)
    case 'close': return state.popupOpen ? close(items, state) : createMachineUpdate(state)
    case 'toggle': return state.popupOpen ? close(items, state) : open(items, state, policies)
    case 'next': return move(items, state, 1, policies)
    case 'previous': return move(items, state, -1, policies)
    case 'accept': return accept(items, state, state.cursor.current, policies)
    case 'clear': return clear(items, state)
  }
  return fail('transition-rejection', 'invalid-combobox-event', 'Combobox event must be text, navigation, popup, acceptance, or clearing.', { event })
}

/**
 * Whether an event only opens the popup or moves in it, or changes the text or the value. Closing is always allowed, so
 * a combobox that is disabled while its popup is open does not leave the popup over the page.
 */
export function comboboxIntent<ID extends StableID>(
  event: ComboboxEvent<ID>,
  { popupOpen }: Pick<ComboboxState<ID>, 'popupOpen'>,
): InteractionIntent {
  if (event === 'close' || (event === 'toggle' && popupOpen)) return 'configure'
  if (typeof event === 'string') return event === 'accept' || event === 'clear' ? 'mutate' : 'navigate'
  return event.type === 'text' && event.event.type === 'select' ? 'navigate' : 'mutate'
}

/** Whether a command still fits the state, in which the owner may have kept a part. */
export function comboboxCommandFits<ID extends StableID>(command: ComboboxCommand<ID>, state: ComboboxState<ID>): boolean {
  switch (command.type) {
    case 'focus': return state.popupOpen && state.cursor.current === command.id
    case 'close-popup': return !state.popupOpen
    case 'accept': return true
  }
}

/**
 * Takes a new value, text, open state, cursor or set of candidates from the owner.
 *
 * The value stays when the candidates no longer hold it. A new value names itself in the text, except while a person
 * composes text. One that is given up empties a text that named it and leaves a typed text alone. A popup that opens
 * starts where the person asked for, or on the value. The current candidate stays as long as it can be chosen.
 * Candidates that arrive while something is searched offer their first match, also when no candidate was current.
 */
export function synchronizeComboboxState<ID extends StableID>(
  items: ComboboxItems<ID>,
  accepted: ComboboxState<NoInfer<ID>>,
  input: ComboboxOwnerInput<NoInfer<ID>> = {},
  policies: ComboboxPolicies<NoInfer<ID>> = {},
): Result<ComboboxUpdate<ID>> {
  const known = canonicalOwner(accepted) === undefined ? knownState(items, accepted, 'construction') : ok(accepted)
  if (!known.ok) return known
  const before = known.value, arrived = !hasCanonicalState(items.ids, before)
  const { value = before.value, popupOpen = before.popupOpen } = input
  const invalid = checkOwnerParts({ value, popupOpen, query: input.query }) ?? checkPolicies(policies, 'construction')
  if (invalid !== null) return invalid
  const written = ownerText(before, input, { value, label: labelOf(items, value) })
  if (!written.ok) return written
  const next = { ...written.value, popupOpen, value }
  const current = input.current === undefined
    ? ownerCursor(items, before, { ...next, arrived }, policies)
    : givenCursor(items, input.current)
  if (!current.ok) return current
  const state = change(items, before, { ...next, cursor: cursorAt(before, current.value) })
  return createMachineUpdate<ComboboxState<ID>, ComboboxCommand<ID>>(
    state,
    before.popupOpen && !popupOpen ? [{ type: 'close-popup' }] : popupOpen ? focusOf(before, current.value) : [],
  )
}

/**
 * Keeps the parts that the owner holds. A text that names the value waits for the owner of the value to answer too, both
 * for a candidate that is taken and for a value that is cleared. A text that a person empties is typed, so it does not
 * wait. A popup that stays open against a request to close keeps its cursor. One that waits for its owner to open it
 * remembers where the person asked to start.
 */
export function reconcileComboboxState<ID extends StableID>(
  items: ComboboxItems<ID>,
  previous: ComboboxState<NoInfer<ID>>,
  proposed: ComboboxState<NoInfer<ID>>,
  controlled: ComboboxControlledParts,
): ComboboxState<ID> {
  const chosen = proposed.value !== previous.value
  const popupOpen = controlled.popupOpen === true ? previous.popupOpen : proposed.popupOpen
  const { value } = controlled.value === true ? previous : proposed
  const named = proposed.query === null && (proposed.value !== null || previous.query === null)
  const { text, query } = controlled.text === true || (controlled.value === true && chosen && named) ? previous : proposed
  let { cursor } = proposed
  if (controlled.current === true) cursor = previous.cursor
  else if (popupOpen && !proposed.popupOpen) cursor = chosen ? cursorAt(previous, proposed.value) : previous.cursor
  // The candidates that show still answer the text before.
  else if (popupOpen && query !== proposed.query) cursor = previous.cursor
  const parts = { text, query, popupOpen, cursor, value }
  return change(items, holds(previous, parts) ? previous : proposed, parts)
}

function comboboxState<ID extends StableID>(items: ComboboxItems<ID>, state: ComboboxState<ID>): ComboboxState<ID> {
  const { text, query, popupOpen, cursor, value } = state
  return bindCanonicalState(items.ids, Object.freeze({ text, query, popupOpen, cursor, value }))
}

/** The state with other parts, or the state itself when none of them is another one. */
function change<ID extends StableID>(
  items: ComboboxItems<ID>,
  state: ComboboxState<ID>,
  patch: Partial<ComboboxState<ID>>,
): ComboboxState<ID> {
  return hasCanonicalState(items.ids, state) && holds(state, patch) ? state : comboboxState(items, { ...state, ...patch })
}

function holds<ID extends StableID>(state: ComboboxState<ID>, parts: Partial<ComboboxState<ID>>): boolean {
  return (Object.keys(parts) as (keyof ComboboxState<ID>)[]).every((name) => parts[name] === state[name])
}

function cursorAt<ID extends StableID>({ cursor }: ComboboxState<ID>, current: ID | null): CursorState<ID> {
  return cursor.current === current ? cursor : current === null ? NO_CURSOR : createCursorState(current)
}

/** The state itself when it was made for these candidates, or else a checked copy that nobody outside can change. */
function knownState<ID extends StableID>(
  items: ComboboxItems<ID>,
  state: ComboboxState<ID>,
  errorClass: OwnerErrorClass,
): Result<ComboboxState<ID>> {
  if (hasCanonicalState(items.ids, state)) return ok(state)
  const { text, query, popupOpen, value, cursor } = state
  const checked = tryCreateComboboxState(items, { text, query, popupOpen, value, current: cursor.current })
  return checked.ok ? checked : { ok: false, error: { ...checked.error, class: errorClass } }
}

function labelOf<ID extends StableID>(items: ComboboxItems<ID>, value: ID | null): string | undefined {
  return value === null ? '' : items.labels.get(value)
}

function committedText(text: TextEditingState): string {
  return text.composition === null ? text.snapshot.text : text.composition.baseline.text
}

/** A text names the value when it is its label, or when nobody knows the label yet. */
function queryOf(label: string | undefined, text: string): string | null {
  return label === undefined || label === text ? null : text
}

function isSearching(query: string | null): query is string {
  return query !== null && query !== ''
}

function initialText<ID extends StableID>(
  { text, inputValue }: ComboboxStateInput<ID>,
  label = '',
): Result<TextEditingState> {
  if (text !== undefined) {
    return inputValue === undefined
      ? normalizeTextEditingState(text)
      : fail('construction', 'ambiguous-combobox-text', 'Combobox state accepts either text or inputValue, not both.')
  }
  if (inputValue !== undefined && typeof inputValue !== 'string') {
    return fail('construction', 'invalid-combobox-input-value', 'Combobox inputValue must be a string.')
  }
  return textAtEnd(inputValue ?? label)
}

function textAtEnd(text: string): Result<TextEditingState> {
  return tryCreateTextEditingState(text, { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length })
}

/** Whether a person can take a candidate now. */
function usableFor<ID extends StableID>(
  { labels }: ComboboxItems<ID>,
  query: string | null,
  { matches, eligible }: ComboboxPolicies<ID>,
): (id: ID) => boolean {
  return (id) => eligible?.(id) !== false && (matches === undefined || matches(labels.get(id) as string, query ?? '', id))
}

function firstUsable<ID extends StableID>(
  items: ComboboxItems<ID>,
  query: string | null,
  policies: ComboboxPolicies<ID>,
  direction: -1 | 1 = 1,
): Result<ID | null> {
  return asTransitionRejection(findEligibleFromEdge(items.ids, direction, { eligible: usableFor(items, query, policies) }))
}

/** Where a person stands before the first step: on the value, or on the first match of what is searched. */
function entry<ID extends StableID>(
  items: ComboboxItems<ID>,
  { value, query }: Pick<ComboboxState<ID>, 'value' | 'query'>,
  policies: ComboboxPolicies<ID>,
): Result<ID | null> {
  if (!isSearching(query)) {
    return ok(value !== null && items.ids.contains(value) && usableFor(items, query, policies)(value) ? value : null)
  }
  // Only the owner knows whether its candidates already answer the text.
  return policies.matches === undefined ? ok(null) : firstUsable(items, query, policies)
}

function open<ID extends StableID>(
  items: ComboboxItems<ID>,
  state: ComboboxState<ID>,
  policies: ComboboxPolicies<ID>,
): Result<ComboboxUpdate<ID>> {
  const { cursor: { current }, query } = state
  const target = current !== null && usableFor(items, query, policies)(current) ? ok(current) : entry(items, state, policies)
  return target.ok ? moveTo(items, state, target.value) : target
}

function close<ID extends StableID>(items: ComboboxItems<ID>, state: ComboboxState<ID>): Result<ComboboxUpdate<ID>> {
  return createMachineUpdate<ComboboxState<ID>, ComboboxCommand<ID>>(
    change(items, state, { popupOpen: false, cursor: NO_CURSOR }),
    [{ type: 'close-popup' }],
  )
}

function move<ID extends StableID>(
  items: ComboboxItems<ID>,
  state: ComboboxState<ID>,
  direction: -1 | 1,
  policies: ComboboxPolicies<ID>,
): Result<ComboboxUpdate<ID>> {
  const { query, cursor: { current } } = state
  const usable = usableFor(items, query, policies)
  if (state.popupOpen && current !== null) {
    const target = movementTarget(items.ids.move(current, direction, policies.boundary ?? 'stop', { eligible: usable }))
    return target.ok ? moveTo(items, state, target.value ?? current) : target
  }
  if (current !== null && usable(current)) return moveTo(items, state, current)
  const target = isSearching(query) ? ok(null) : entry(items, state, policies)
  if (!target.ok) return target
  const edge = target.value === null ? firstUsable(items, query, policies, direction) : target
  return edge.ok ? moveTo(items, state, edge.value) : edge
}

function moveTo<ID extends StableID>(
  items: ComboboxItems<ID>,
  state: ComboboxState<ID>,
  current: ID | null,
): Result<ComboboxUpdate<ID>> {
  return createMachineUpdate(change(items, state, { popupOpen: true, cursor: cursorAt(state, current) }), focusOf(state, current))
}

/** The focus of a candidate that becomes the current one, or that shows again with its popup. */
function focusOf<ID extends StableID>(before: ComboboxState<ID>, current: ID | null): readonly ComboboxCommand<ID>[] {
  return current === null || (before.popupOpen && before.cursor.current === current) ? [] : [{ type: 'focus', id: current }]
}

function edit<ID extends StableID>(
  items: ComboboxItems<ID>,
  state: ComboboxState<ID>,
  event: TextEvent,
  policies: ComboboxPolicies<ID>,
): Result<ComboboxUpdate<ID>> {
  const edited = applyTextEvent(state.text, event)
  if (!edited.ok) return edited
  const text = sameTextEditingState(edited.value.state, state.text) ? state.text : edited.value.state
  if (event.type === 'select') return createMachineUpdate(change(items, state, { text }))
  const written = committedText(text), typed = written !== committedText(state.text)
  const query = typed ? written : state.query
  const next = change(items, state, { text, query, value: typed && written === '' ? null : state.value })
  // The end of a composition is no typing, and may come after the popup was closed.
  const popupOpen = state.popupOpen || (event.type !== 'composition-commit' && event.type !== 'composition-cancel')
  if (!popupOpen) return createMachineUpdate(next)
  const { current } = state.cursor
  if (state.popupOpen && query === state.query && current !== null && usableFor(items, query, policies)(current)) return createMachineUpdate(next)
  const target = entry(items, next, policies)
  return target.ok
    ? createMachineUpdate(change(items, next, { popupOpen, cursor: cursorAt(state, target.value) }), focusOf(state, target.value))
    : target
}

function accept<ID extends StableID>(
  items: ComboboxItems<ID>,
  state: ComboboxState<ID>,
  id: ID | null,
  policies: ComboboxPolicies<ID>,
): Result<ComboboxUpdate<ID>> {
  if (!state.popupOpen) return fail('transition-rejection', 'combobox-popup-closed', 'A combobox candidate can be taken only while the popup is open.')
  if (id === null) return fail('transition-rejection', 'no-candidate', 'Combobox acceptance requires a current candidate.')
  if (state.text.composition !== null) {
    return fail('transition-rejection', 'composition-active', 'Combobox acceptance requires composition to be committed or cancelled first.')
  }
  if (!items.ids.contains(id) || !usableFor(items, state.query, policies)(id)) {
    return fail('transition-rejection', 'combobox-candidate-unavailable', 'Combobox acceptance requires a candidate that matches and can be chosen.', { id })
  }
  const text = textAtEnd(items.labels.get(id) as string)
  if (!text.ok) return text
  return createMachineUpdate<ComboboxState<ID>, ComboboxCommand<ID>>(
    comboboxState(items, { text: text.value, query: null, popupOpen: false, cursor: NO_CURSOR, value: id }),
    [{ type: 'accept', id }, { type: 'close-popup' }],
  )
}

function clear<ID extends StableID>(items: ComboboxItems<ID>, state: ComboboxState<ID>): Result<ComboboxUpdate<ID>> {
  if (state.value === null && state.text.snapshot.text === '') return createMachineUpdate(state)
  const text = textAtEnd('')
  return text.ok ? createMachineUpdate(change(items, state, { text: text.value, query: null, value: null, cursor: NO_CURSOR })) : text
}

function ownerText<ID extends StableID>(
  before: ComboboxState<ID>,
  { text: given, query: known }: ComboboxOwnerInput<ID>,
  { value, label }: { readonly value: ID | null; readonly label: string | undefined },
): Result<Pick<ComboboxState<ID>, 'text' | 'query'>> {
  const { text, query } = before, chosen = value !== before.value
  if (given !== undefined) {
    const normalized = normalizeTextEditingState(given)
    if (!normalized.ok) return normalized
    const written = committedText(normalized.value)
    return ok({
      text: sameTextEditingState(normalized.value, text) ? text : normalized.value,
      query: known !== undefined ? known
        : written !== committedText(text) ? queryOf(label, written)
        : chosen && label === written ? null
        : query,
    })
  }
  if (text.composition !== null || (query !== null && (!chosen || value === null))) return ok({ text, query })
  // A value whose label nobody knows yet keeps the text that stood for it, and a new one has none.
  const name = label ?? (chosen ? '' : text.snapshot.text)
  const named = name === text.snapshot.text ? ok(text) : textAtEnd(name)
  return named.ok ? ok({ text: named.value, query: null }) : named
}

function givenCursor<ID extends StableID>(items: ComboboxItems<ID>, current: ID | null): Result<ID | null> {
  return current === null || items.ids.contains(current)
    ? ok(current)
    : fail('construction', 'combobox-cursor-outside-domain', 'Combobox cursor must exist in the candidate domain.', { current })
}

function ownerCursor<ID extends StableID>(
  items: ComboboxItems<ID>,
  before: ComboboxState<ID>,
  next: Pick<ComboboxState<ID>, 'value' | 'query' | 'popupOpen'> & { readonly arrived: boolean },
  policies: ComboboxPolicies<ID>,
): Result<ID | null> {
  if (!next.popupOpen) return ok(null)
  const { query, arrived } = next, { current } = before.cursor
  const stands = query === before.query && current !== null && items.ids.contains(current) && usableFor(items, query, policies)(current)
  if (stands) return ok(current)
  // Candidates that come while something is searched are the answer to it.
  if (arrived && isSearching(query)) return firstUsable(items, query, policies)
  if (!before.popupOpen || query !== before.query) return entry(items, next, policies)
  if (current === null) return ok(null)
  const start = isSearching(query) ? ok(null) : entry(items, next, policies)
  return start.ok && start.value === null ? firstUsable(items, query, policies) : start
}

type OwnerErrorClass = Extract<ErrorClass, 'construction' | 'transition-rejection'>

function checkOwnerParts({ value, popupOpen, query }: {
  readonly value: unknown
  readonly popupOpen: unknown
  readonly query: unknown
}): Result<never> | null {
  if (value !== null && !isStableID(value)) return fail('construction', 'invalid-combobox-value', 'Combobox value must be a stable ID or null.')
  if (typeof popupOpen !== 'boolean') return fail('construction', 'invalid-popup-state', 'Combobox popupOpen must be boolean.')
  return query === undefined || query === null || isWellFormedPlainText(query as string)
    ? null
    : fail('construction', 'invalid-combobox-query', 'Combobox query must be well-formed plain text or null.')
}

function checkPolicies<ID extends StableID>(policies: ComboboxPolicies<ID>, errorClass: OwnerErrorClass): Result<never> | null {
  if (typeof policies !== 'object' || policies === null) {
    return fail(errorClass, 'invalid-combobox-policies', 'Combobox policies must be an object.')
  }
  const { matches, eligible, boundary = 'stop' } = policies
  if (matches !== undefined && typeof matches !== 'function') {
    return fail(errorClass, 'invalid-filter-policy', 'Combobox matches policy must be a function.')
  }
  if (eligible !== undefined && typeof eligible !== 'function') {
    return fail(errorClass, 'invalid-combobox-policies', 'Combobox eligible policy must be a function.')
  }
  return boundary === 'stop' || boundary === 'wrap'
    ? null
    : fail(errorClass, 'invalid-combobox-boundary', 'Combobox boundary must be stop or wrap.', { boundary })
}
