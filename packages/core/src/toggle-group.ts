import { unwrap } from './result.js'
import type { InteractionIntent } from './interaction.js'
import type { Result, StableID } from './shared.js'
import {
  choiceEligibility,
  createChoiceController,
  type ChoiceControlledValues,
  type ChoiceController,
  type ChoiceHost,
  type ChoiceValueOptions,
} from './choice-controller.js'
import { tryCreateSequence, type Sequence } from './structures/sequence.js'
import { fail } from './internal/kernel/foundation.js'
import {
  applyListboxEvent,
  type ListboxCommand,
  type ListboxPolicies,
  type ListboxState,
  type ListboxStateInput,
  type ListboxUpdate,
  tryCreateListboxState,
} from './internal/composites/listbox.composite.js'
import type { SelectionMode } from './internal/state/selection.state.js'

export type ToggleGroupEvent<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'press'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'press'; readonly id: ID }
export type ToggleGroupCommand<ID extends StableID = StableID> =
  Extract<ListboxCommand<ID>, { readonly type: 'focus' }>
export type { CursorState } from './internal/state/cursor.state.js'
export type { SelectionState } from './internal/state/selection.state.js'
export type ToggleGroupState<ID extends StableID = StableID> = ListboxState<ID>
export type ToggleGroupStateInput<ID extends StableID = StableID> = ListboxStateInput<ID>
export type ToggleGroupUpdate<ID extends StableID = StableID> =
  Omit<ListboxUpdate<ID>, 'commands'>
  & { readonly commands: readonly ToggleGroupCommand<ID>[] }
/** Whether one item can be pressed at a time or several. */
export type ToggleGroupSelectionMode = SelectionMode
/** `selectionMode` defaults to `single`. */
export type ToggleGroupPolicies<ID extends StableID = StableID> =
  Omit<ListboxPolicies<ID>, 'selectionFollowsFocus' | 'selectOnActivate'>

export function createToggleGroupState<ID extends StableID>(
  domain: Sequence<ID>,
  input: ToggleGroupStateInput<NoInfer<ID>> = {},
  selectionMode: ToggleGroupSelectionMode = 'single',
): ToggleGroupState<ID> {
  return unwrap(tryCreateToggleGroupState(domain, input, selectionMode))
}

export function tryCreateToggleGroupState<ID extends StableID>(
  domain: Sequence<ID>,
  input: ToggleGroupStateInput<NoInfer<ID>> = {},
  selectionMode: ToggleGroupSelectionMode = 'single',
): Result<ToggleGroupState<ID>> {
  return tryCreateListboxState(domain, input, selectionMode)
}

export function applyToggleGroupEvent<ID extends StableID>(
  domain: Sequence<ID>,
  state: ToggleGroupState<NoInfer<ID>>,
  event: ToggleGroupEvent<NoInfer<ID>>,
  policies: ToggleGroupPolicies<NoInfer<ID>> = {},
): Result<ToggleGroupUpdate<ID>> {
  if (!isToggleGroupEvent<ID>(event)) {
    return fail('transition-rejection', 'invalid-toggle-group-event', 'Toggle group event is not part of the accepted vocabulary.', { event })
  }
  const mapped = typeof event === 'object'
    ? event.type === 'press' ? { type: 'toggle' as const, id: event.id } : event
    : event === 'press' ? 'toggle' as const : event
  const result = applyListboxEvent(domain, state, mapped, {
    ...policies,
    boundary: policies.boundary ?? 'wrap',
    deselectable: policies.deselectable ?? true,
    selectionMode: policies.selectionMode ?? 'single',
    selectionFollowsFocus: false,
  })
  return result as Result<ToggleGroupUpdate<ID>>
}

/** Whether an event only moves in the group or may change what is pressed. */
export function toggleGroupIntent<ID extends StableID>(event: ToggleGroupEvent<ID>): InteractionIntent {
  return event === 'press' || (typeof event === 'object' && event.type === 'press') ? 'mutate' : 'navigate'
}

export interface ToggleGroupControllerOptions<ID extends StableID = StableID> extends ChoiceValueOptions<ID> {
  readonly items: readonly ID[]
  readonly disabled?: boolean
  readonly readOnly?: boolean
  /** Whether one item can be pressed at a time or several. Defaults to `single`. */
  readonly selectionMode?: ToggleGroupSelectionMode
  /** Whether a person may release a pressed item. Defaults to `true`. */
  readonly deselectable?: boolean
  readonly policies?: Omit<ToggleGroupPolicies<ID>, 'selectionMode' | 'deselectable'>
  readonly disabledItems?: readonly ID[]
}

/** The values of a toggle group that its owner holds. */
export type ToggleGroupControlledValues<ID extends StableID = StableID> = ChoiceControlledValues<ID>

/** A toggle group without a screen. */
export type ToggleGroupController<ID extends StableID, Input, Effect> =
  ChoiceController<ID, ToggleGroupEvent<ID>, Input, Effect>

export function createToggleGroupController<ID extends StableID, Input, Effect>(
  options: ToggleGroupControllerOptions<ID>,
  host: ChoiceHost<Input, ToggleGroupEvent<ID>, ToggleGroupCommand<ID>, Effect>,
): Result<ToggleGroupController<ID, Input, Effect>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const eligible = choiceEligibility(domain.value, options)
  if (!eligible.ok) return eligible
  const { selectionMode = 'single', deselectable } = options
  const policies = Object.freeze({
    ...options.policies,
    eligible: eligible.value,
    selectionMode,
    ...(deselectable === undefined ? {} : { deselectable }),
  })
  return createChoiceController({
    name: 'toggle group',
    domain: domain.value,
    policies,
    create: (input) => tryCreateToggleGroupState(domain.value, input, selectionMode),
    apply: (state, event: ToggleGroupEvent<ID>) => applyToggleGroupEvent(domain.value, state, event, policies),
    intent: toggleGroupIntent,
  }, options, host)
}

function isToggleGroupEvent<ID extends StableID>(value: unknown): value is ToggleGroupEvent<ID> {
  const type = typeof value === 'object' && value !== null && 'type' in value ? value.type : value
  return type === 'press' || (typeof value === 'object'
    ? type === 'focus'
    : type === 'next' || type === 'previous' || type === 'first' || type === 'last')
}
