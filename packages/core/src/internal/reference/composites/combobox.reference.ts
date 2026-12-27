import type { StableID } from '../../../shared.js'
import type { ComboboxCommand, ComboboxEvent, ComboboxItem, ComboboxPolicies } from '../../composites/combobox.composite.js'
import type { TextEditingState, TextEvent } from '../../editing/text.editing.js'
import {
  createReferenceTextEditingState,
  referenceCancelTextComposition,
  referenceCommitTextComposition,
  referenceReplaceTextState,
  referenceSelectTextState,
  referenceSettleTextComposition,
  referenceStartTextComposition,
  referenceUpdateTextComposition,
} from '../editing/text.reference.js'

/** The rules of a combobox as sentences about plain lists. It scans everything and shares nothing with the machine. */
export interface ReferenceCombobox<ID extends StableID = StableID> {
  readonly text: TextEditingState
  readonly query: string | null
  readonly open: boolean
  readonly current: ID | null
  readonly value: ID | null
}

export interface ReferenceComboboxInput<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly text?: TextEditingState
  readonly open?: boolean
  readonly current?: ID | null
}

export type ReferenceComboboxResult<ID extends StableID> =
  | { readonly ok: true; readonly state: ReferenceCombobox<ID>; readonly commands: readonly ComboboxCommand<ID>[] }
  | { readonly ok: false; readonly errorCode: string }

type Items<ID extends StableID> = readonly ComboboxItem<ID>[]

export function createReferenceCombobox<ID extends StableID>(
  items: Items<ID>,
  input: ReferenceComboboxInput<ID> = {},
  policies: ComboboxPolicies<ID> = {},
): ReferenceCombobox<ID> {
  const value = input.value ?? null, open = input.open ?? false
  const text = input.text ?? endingText(labelOf(items, value) ?? '')
  const query = names(items, value, committed(text)) ? null : committed(text)
  return { text, query, open, value, current: input.current !== undefined ? input.current : open ? startOf(items, { value, query }, policies) : null }
}

export function referenceApplyComboboxEvent<ID extends StableID>(
  items: Items<ID>,
  state: ReferenceCombobox<ID>,
  event: ComboboxEvent<ID>,
  policies: ComboboxPolicies<ID> = {},
): ReferenceComboboxResult<ID> {
  if (typeof event === 'object' && event.type === 'text') return typeText(items, state, event.event, policies)
  if (typeof event === 'object') return take(items, state, event.id, policies)
  if (event === 'accept') return take(items, state, state.current, policies)
  if (event === 'clear') {
    const empty = state.value === null && state.text.snapshot.text === ''
    return accepted(empty ? state : { text: endingText(''), query: null, open: state.open, current: null, value: null })
  }
  const closes = event === 'close' || (event === 'toggle' && state.open)
  if (closes) return state.open ? accepted({ ...state, open: false, current: null }, [{ type: 'close-popup' }]) : accepted(state)
  if (event === 'open' || event === 'toggle') {
    if (state.open) return accepted(state)
    const waits = state.current !== null && takeable(items, state.query, policies).includes(state.current)
    return show(state, waits ? state.current : startOf(items, state, policies))
  }
  return step(items, state, event === 'next' ? 1 : -1, policies)
}

/** What becomes of the state when its owner gives another value, text, open state or list. */
export function referenceGiveCombobox<ID extends StableID>(
  { items, previousItems }: { readonly items: Items<ID>; readonly previousItems: Items<ID> },
  state: ReferenceCombobox<ID>,
  given: ReferenceComboboxInput<ID>,
  policies: ComboboxPolicies<ID> = {},
): { readonly state: ReferenceCombobox<ID>; readonly commands: readonly ComboboxCommand<ID>[] } {
  const value = given.value === undefined ? state.value : given.value
  const { text, query } = ownerText(items, state, given.text, value)
  const next = { text, query, value, open: given.open ?? state.open }
  const standing = ownerPlace({ items, arrived: items !== previousItems }, state, next, policies)
  const current = given.current !== undefined ? given.current : next.open ? standing : null
  const closed = state.open && !next.open, shows = next.open && current !== null && (!state.open || current !== state.current)
  return {
    state: { ...next, current },
    commands: closed ? [{ type: 'close-popup' }] : shows ? [{ type: 'focus', id: current }] : [],
  }
}

function ownerText<ID extends StableID>(
  items: Items<ID>,
  { text, query, value: before }: ReferenceCombobox<ID>,
  given: TextEditingState | undefined,
  value: ID | null,
): Pick<ReferenceCombobox<ID>, 'text' | 'query'> {
  const label = labelOf(items, value), chosen = value !== before
  if (given !== undefined) {
    const same = committed(given) === committed(text)
    if (!same) return { text: given, query: names(items, value, committed(given)) ? null : committed(given) }
    return { text: given, query: chosen && committed(given) === label ? null : query }
  }
  const composing = text.composition !== null, typed = query !== null
  if (composing || (typed && !(chosen && value !== null))) return { text, query }
  if (label === undefined && !chosen) return { text, query: null }
  const name = label ?? ''
  return { text: text.snapshot.text === name ? text : endingText(name), query: null }
}

function ownerPlace<ID extends StableID>(
  { items, arrived }: { readonly items: Items<ID>; readonly arrived: boolean },
  before: ReferenceCombobox<ID>,
  next: Pick<ReferenceCombobox<ID>, 'value' | 'query'>,
  policies: ComboboxPolicies<ID>,
): ID | null {
  const list = takeable(items, next.query, policies), first = list[0] ?? null
  const searched = next.query !== null && next.query !== ''
  const sameQuestion = next.query === before.query
  if (sameQuestion && before.current !== null && list.includes(before.current)) return before.current
  if (searched && arrived) return first
  if (!before.open || !sameQuestion) return startOf(items, next, policies)
  if (before.current === null) return null
  return searched ? first : startOf(items, next, policies) ?? first
}

function typeText<ID extends StableID>(
  items: Items<ID>,
  state: ReferenceCombobox<ID>,
  event: TextEvent,
  policies: ComboboxPolicies<ID>,
): ReferenceComboboxResult<ID> {
  const text = referenceApplyTextEvent(state.text, event)
  if (typeof text === 'string') return { ok: false, errorCode: text }
  if (event.type === 'select') return accepted({ ...state, text })
  const written = committed(text), before = committed(state.text), query = written === before ? state.query : written
  const value = before !== '' && written === '' ? null : state.value
  const ends = event.type === 'composition-commit' || event.type === 'composition-cancel'
  if (ends && !state.open) return accepted({ ...state, text, query, value })
  const stays = state.open && query === state.query && state.current !== null && takeable(items, query, policies).includes(state.current)
  return show({ ...state, text, query, value }, stays ? state.current : startOf(items, { value, query }, policies))
}

function step<ID extends StableID>(
  items: Items<ID>,
  state: ReferenceCombobox<ID>,
  direction: -1 | 1,
  policies: ComboboxPolicies<ID>,
): ReferenceComboboxResult<ID> {
  const { boundary = 'stop' } = policies
  if (boundary !== 'stop' && boundary !== 'wrap') return { ok: false, errorCode: 'invalid-combobox-boundary' }
  const list = takeable(items, state.query, policies)
  const facing = direction > 0 ? list : [...list].reverse()
  if (state.open && state.current !== null) {
    const place = (id: ID): number => items.findIndex((item) => item.id === id) * direction
    const from = place(state.current)
    const ahead = facing.find((id) => place(id) > from)
    const around = boundary === 'wrap' ? facing.find((id) => place(id) < from) : undefined
    return show(state, ahead ?? around ?? state.current)
  }
  if (state.current !== null && list.includes(state.current)) return show(state, state.current)
  const rests = state.query === null || state.query === ''
  return show(state, rests && state.value !== null && list.includes(state.value) ? state.value : facing[0] ?? null)
}

function take<ID extends StableID>(
  items: Items<ID>,
  state: ReferenceCombobox<ID>,
  id: ID | null,
  policies: ComboboxPolicies<ID>,
): ReferenceComboboxResult<ID> {
  if (!state.open) return { ok: false, errorCode: 'combobox-popup-closed' }
  if (id === null) return { ok: false, errorCode: 'no-candidate' }
  if (state.text.composition !== null) return { ok: false, errorCode: 'composition-active' }
  if (!takeable(items, state.query, policies).includes(id)) return { ok: false, errorCode: 'combobox-candidate-unavailable' }
  return accepted(
    { text: endingText(labelOf(items, id) as string), query: null, open: false, current: null, value: id },
    [{ type: 'accept', id }, { type: 'close-popup' }],
  )
}

/** The candidates that a person can take, in their order. */
function takeable<ID extends StableID>(
  items: Items<ID>,
  query: string | null,
  { matches = () => true, eligible = () => true }: ComboboxPolicies<ID>,
): readonly ID[] {
  return items.filter(({ id }) => eligible(id)).filter(({ id, label }) => matches(label, query ?? '', id)).map(({ id }) => id)
}

function startOf<ID extends StableID>(
  items: Items<ID>,
  { value, query }: Pick<ReferenceCombobox<ID>, 'value' | 'query'>,
  policies: ComboboxPolicies<ID>,
): ID | null {
  const list = takeable(items, query, policies)
  if (query !== null && query !== '') return policies.matches === undefined ? null : list[0] ?? null
  return value !== null && list.includes(value) ? value : null
}

function show<ID extends StableID>(state: ReferenceCombobox<ID>, current: ID | null): ReferenceComboboxResult<ID> {
  const news = current !== null && !(state.open && state.current === current)
  return accepted({ ...state, open: true, current }, news ? [{ type: 'focus', id: current }] : [])
}

function labelOf<ID extends StableID>(items: Items<ID>, value: ID | null): string | undefined {
  return value === null ? '' : items.find(({ id }) => id === value)?.label
}

function names<ID extends StableID>(items: Items<ID>, value: ID | null, text: string): boolean {
  const label = labelOf(items, value)
  return label === undefined || label === text
}

function committed({ composition, snapshot }: TextEditingState): string {
  return (composition?.baseline ?? snapshot).text
}

function endingText(text: string): TextEditingState {
  return createReferenceTextEditingState(text, { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length })
}

function accepted<ID extends StableID>(
  state: ReferenceCombobox<ID>,
  commands: readonly ComboboxCommand<ID>[] = [],
): ReferenceComboboxResult<ID> {
  return { ok: true, state, commands }
}

function referenceApplyTextEvent(state: TextEditingState, event: TextEvent): TextEditingState | string {
  try {
    switch (event.type) {
      case 'select': return referenceSelectTextState(state, event.selection)
      case 'replace':
        return referenceReplaceTextState(state, event.startCodeUnitOffset, event.endCodeUnitOffset, event.text, event.selection)
      case 'composition-start':
        return referenceStartTextComposition(state, event.startCodeUnitOffset, event.endCodeUnitOffset, event.text, event.selection)
      case 'composition-update': return referenceUpdateTextComposition(state, event.text, event.selection, event)
      case 'composition-commit':
        return event.text === undefined ? referenceCommitTextComposition(state) : referenceSettleTextComposition(state, event)
      case 'composition-cancel': return referenceCancelTextComposition(state)
    }
  } catch {
    if (event.type === 'select') {
      const { selection } = event
      if (typeof selection !== 'object' || selection === null) return 'invalid-text-selection'
      if ([selection.anchorCodeUnitOffset, selection.focusCodeUnitOffset].some((offset) =>
        !Number.isSafeInteger(offset) || offset < 0 || offset > state.snapshot.text.length)) return 'invalid-text-offset'
      return 'surrogate-boundary'
    }
    if (event.type === 'replace' || event.type === 'composition-start') {
      return state.composition === null ? 'invalid-text-event' : 'composition-active'
    }
    return 'composition-inactive'
  }
}
