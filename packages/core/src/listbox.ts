import {
  choiceEligibility,
  createChoiceController,
  type ChoiceController,
  type ChoiceControlledValues,
  type ChoiceHost,
  type ChoiceValueOptions,
} from './choice-controller.js'
import { fail } from './internal/kernel/foundation.js'
import {
  DEFAULT_LISTBOX_SELECTION_MODE,
  applyListboxEvent,
  findListboxTypeaheadMatch,
  listboxIntent,
  tryCreateListboxState,
  type ListboxCommand,
  type ListboxEvent,
  type ListboxPolicies,
  type ListboxSelectionMode,
  type ListboxState,
} from './internal/composites/listbox.composite.js'
import type { Result, StableID } from './shared.js'
import type { Sequence } from './structures/sequence.js'

export {
  DEFAULT_LISTBOX_SELECTION_MODE,
  applyListboxEvent,
  createListboxState,
  findListboxTypeaheadMatch,
  listboxIntent,
  tryCreateListboxState,
  type ListboxCommand,
  type ListboxEvent,
  type ListboxPolicies,
  type ListboxSelectionMode,
  type ListboxState,
  type ListboxStateInput,
  type ListboxTypeaheadOptions,
  type ListboxUpdate,
} from './internal/composites/listbox.composite.js'

/** How a listbox finds an item by the text that a person types. */
export interface ListboxSearchOptions<ID extends StableID = StableID> {
  readonly textValue: (id: ID) => string
  readonly normalize?: (text: string) => string
  readonly timeoutMs?: number
  readonly now?: () => number
}

export interface ListboxControllerOptions<ID extends StableID = StableID> extends ChoiceValueOptions<ID> {
  readonly domain: Sequence<ID>
  readonly policies?: ListboxPolicies<ID>
  readonly selectionMode?: ListboxSelectionMode
  /** Whether the activation key activates the current item or toggles it. Defaults to `activate`. */
  readonly activationMode?: 'activate' | 'toggle'
  /** Whether Escape clears the choice. An Escape that would clear nothing is refused. Defaults to `true`. */
  readonly clearOnEscape?: boolean
  readonly disabledItems?: readonly ID[]
  readonly disabled?: boolean
  /** The arrow keys still move through a list that cannot change. */
  readonly readOnly?: boolean
  readonly typeahead?: ListboxSearchOptions<ID>
}

/** The values of a listbox that its owner holds. */
export type ListboxControlledValues<ID extends StableID = StableID> = ChoiceControlledValues<ID>

/** A listbox without a screen. */
export type ListboxController<ID extends StableID, Input, Effect> =
  ChoiceController<ID, ListboxEvent<ID>, Input, Effect>

export interface ListboxHost<Input, ID extends StableID, Effect>
  extends ChoiceHost<Input, ListboxEvent<ID>, ListboxCommand<ID>, Effect> {
  /** The text that a key types, or null for a key that types none. */
  readonly toText: (input: Input) => string | null
}

export function createListboxController<ID extends StableID, Input, Effect>(
  options: ListboxControllerOptions<ID>,
  host: ListboxHost<Input, ID, Effect>,
): Result<ListboxController<ID, Input, Effect>> {
  const { domain, typeahead } = options
  const eligible = choiceEligibility(domain, options)
  if (!eligible.ok) return eligible
  const selectionMode = options.selectionMode ?? options.policies?.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE
  const policies: ListboxPolicies<ID> = Object.freeze({
    ...options.policies,
    selectionMode,
    eligible: eligible.value,
    ...(options.readOnly === true ? { selectionFollowsFocus: false } : {}),
  })
  const apply = (state: ListboxState<ID>, event: ListboxEvent<ID>) => applyListboxEvent(domain, state, event, policies)
  const clears = (state: ListboxState<ID>): boolean => {
    if (options.clearOnEscape === false || options.readOnly === true) return false
    const cleared = apply(state, 'clear')
    return cleared.ok && cleared.value.state.selection.size < state.selection.size
  }
  return createChoiceController({
    name: 'listbox',
    domain,
    policies,
    create: (input) => tryCreateListboxState(domain, input, selectionMode),
    apply,
    intent: (event) => listboxIntent(event, policies),
    refine: (event, state) => {
      if (event === 'clear') return clears(state) ? event : null
      return event === 'activate' && options.activationMode === 'toggle' ? 'toggle' : event
    },
    search: typeahead === undefined ? undefined : createListboxSearch(domain, typeahead, policies, host.toText),
  }, options, host)
}

function createListboxSearch<ID extends StableID, Input>(
  domain: Sequence<ID>,
  typeahead: ListboxSearchOptions<ID>,
  { eligible, maxScan }: ListboxPolicies<ID>,
  toText: (input: Input) => string | null,
): (input: Input, state: ListboxState<ID>) => Result<ListboxEvent<ID>> | null {
  let buffer = ''
  let typedAt = Number.NEGATIVE_INFINITY
  return (input, state) => {
    const typed = toText(input)
    if (typed === null) return null
    const now = typeahead.now?.() ?? Date.now()
    const timeoutMs = typeahead.timeoutMs ?? 500
    if (!Number.isFinite(timeoutMs) || timeoutMs < 0) {
      return fail('transition-rejection', 'invalid-typeahead-timeout',
        'Listbox typeahead timeout must be a non-negative finite number.')
    }
    // The same letter typed again stays a search of one letter, which goes to the next match.
    const repeats = buffer.length > 0 && Array.from(buffer).every((character) => character === typed)
    buffer = now - typedAt > timeoutMs || repeats ? typed : `${buffer}${typed}`
    typedAt = now
    const match = findListboxTypeaheadMatch(domain, state.cursor.current, buffer, {
      textValue: typeahead.textValue,
      ...(typeahead.normalize === undefined ? {} : { normalize: typeahead.normalize }),
      ...(eligible === undefined ? {} : { eligible }),
      ...(maxScan === undefined ? {} : { maxScan }),
    })
    if (!match.ok) return match
    return match.value === null
      ? fail('transition-rejection', 'typeahead-no-match',
          'Listbox typeahead did not match an eligible item.', { query: buffer })
      : { ok: true, value: { type: 'focus', id: match.value } }
  }
}
