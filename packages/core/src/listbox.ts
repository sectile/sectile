import {
  choiceEligibility,
  createChoiceController,
  type ChoiceController,
  type ChoiceControlledValues,
  type ChoiceHost,
  type ChoiceValueOptions,
} from './choice-controller.js'
import {
  DEFAULT_LISTBOX_SELECTION_MODE,
  applyListboxEvent,
  listboxIntent,
  tryCreateListboxState,
  type ListboxCommand,
  type ListboxEvent,
  type ListboxPolicies,
  type ListboxSelectionMode,
  type ListboxState,
} from './internal/composites/listbox.composite.js'
import type { OwnedSearch, SearchedController } from './owned-controller.js'
import type { Result, StableID } from './shared.js'
import type { Sequence } from './structures/sequence.js'
import { tryCreateTypeahead, type TypeaheadOptions } from './typeahead.js'

export {
  DEFAULT_LISTBOX_SELECTION_MODE,
  applyListboxEvent,
  createListboxState,
  listboxIntent,
  tryCreateListboxState,
  type ListboxCommand,
  type ListboxEvent,
  type ListboxPolicies,
  type ListboxSelectionMode,
  type ListboxState,
  type ListboxStateInput,
  type ListboxUpdate,
} from './internal/composites/listbox.composite.js'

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
  /** Finds an item by the text that a person types. */
  readonly typeahead?: TypeaheadOptions<ID>
  /** Runs for an item that a person activated, after the owner has heard of the new value. */
  readonly onActivate?: (id: ID) => void
}

/** The values of a listbox that its owner holds. */
export type ListboxControlledValues<ID extends StableID = StableID> = ChoiceControlledValues<ID>

/** A listbox without a screen. */
export type ListboxController<ID extends StableID, Input, Effect> =
  & ChoiceController<ID, ListboxEvent<ID>, Input, Effect>
  & SearchedController<ListboxEvent<ID>, Input>

export type ListboxHost<Input, ID extends StableID, Effect> =
  ChoiceHost<Input, ListboxEvent<ID>, ListboxCommand<ID>, Effect>

export function createListboxController<ID extends StableID, Input, Effect>(
  options: ListboxControllerOptions<ID>,
  host: ListboxHost<Input, ID, Effect>,
): Result<ListboxController<ID, Input, Effect>> {
  const { domain } = options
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
  const typeahead = options.typeahead === undefined ? undefined : tryCreateTypeahead(options.typeahead)
  if (typeahead?.ok === false) return typeahead
  const search: OwnedSearch<ListboxState<ID>, ListboxEvent<ID>> | undefined = typeahead === undefined ? undefined : {
    type: (key, state) => {
      const found = typeahead.value.type(key, {
        items: domain, current: state.cursor.current, eligible: policies.eligible, maxScan: policies.maxScan,
      })
      return found?.ok === true ? { ok: true, value: { type: 'focus', id: found.value } } : found
    },
    end: typeahead.value.end,
  }
  return createChoiceController({
    name: 'listbox',
    domain,
    policies,
    create: (input) => tryCreateListboxState(domain, input, selectionMode),
    apply,
    intent: (event) => listboxIntent(event, policies),
    report: ({ type, id }) => { if (type === 'activate') options.onActivate?.(id) },
    refine: (event, state) => {
      if (event === 'clear') return clears(state) ? event : null
      return event === 'activate' && options.activationMode === 'toggle' ? 'toggle' : event
    },
    search: () => search,
  }, options, host)
}
