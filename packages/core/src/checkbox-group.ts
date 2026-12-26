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

export type CheckboxGroupEvent<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'toggle'
  | 'clear'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'toggle'; readonly id: ID }
export type CheckboxGroupCommand<ID extends StableID = StableID> =
  Extract<ListboxCommand<ID>, { readonly type: 'focus' }>
export type { CursorState } from './internal/state/cursor.state.js'
export type { SelectionState } from './internal/state/selection.state.js'
export type CheckboxGroupState<ID extends StableID = StableID> = ListboxState<ID>
export type CheckboxGroupStateInput<ID extends StableID = StableID> = ListboxStateInput<ID>
export type CheckboxGroupPolicies<ID extends StableID = StableID> =
  Omit<ListboxPolicies<ID>, 'selectionMode' | 'selectionFollowsFocus' | 'selectOnActivate'>
export type CheckboxGroupUpdate<ID extends StableID = StableID> =
  Omit<ListboxUpdate<ID>, 'commands'>
  & { readonly commands: readonly CheckboxGroupCommand<ID>[] }

export function createCheckboxGroupState<ID extends StableID>(
  domain: Sequence<ID>,
  input: CheckboxGroupStateInput<NoInfer<ID>> = {},
): CheckboxGroupState<ID> {
  return unwrap(tryCreateCheckboxGroupState(domain, input))
}

export function tryCreateCheckboxGroupState<ID extends StableID>(
  domain: Sequence<ID>,
  input: CheckboxGroupStateInput<NoInfer<ID>> = {},
): Result<CheckboxGroupState<ID>> {
  return tryCreateListboxState(domain, input, 'multiple')
}

export function applyCheckboxGroupEvent<ID extends StableID>(
  domain: Sequence<ID>,
  state: CheckboxGroupState<NoInfer<ID>>,
  event: CheckboxGroupEvent<NoInfer<ID>>,
  policies: CheckboxGroupPolicies<NoInfer<ID>> = {},
): Result<CheckboxGroupUpdate<ID>> {
  if (!isCheckboxGroupEvent<ID>(event)) {
    return fail('transition-rejection', 'invalid-checkbox-group-event', 'Checkbox group event is not part of the accepted vocabulary.', { event })
  }
  const result = applyListboxEvent(domain, state, event, {
    ...policies,
    selectionMode: 'multiple',
    selectionFollowsFocus: false,
  })
  return result as Result<CheckboxGroupUpdate<ID>>
}

/** Whether an event only moves in the group or may change what is checked. */
export function checkboxGroupIntent<ID extends StableID>(event: CheckboxGroupEvent<ID>): InteractionIntent {
  const type = typeof event === 'object' ? event.type : event
  return type === 'toggle' || type === 'clear' ? 'mutate' : 'navigate'
}

export interface CheckboxGroupControllerOptions<ID extends StableID = StableID> extends ChoiceValueOptions<ID> {
  readonly items: readonly ID[]
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly policies?: CheckboxGroupPolicies<ID>
  readonly disabledItems?: readonly ID[]
}

/** The values of a checkbox group that its owner holds. */
export type CheckboxGroupControlledValues<ID extends StableID = StableID> = ChoiceControlledValues<ID>

/** A checkbox group without a screen. */
export type CheckboxGroupController<ID extends StableID, Input, Effect> =
  ChoiceController<ID, CheckboxGroupEvent<ID>, Input, Effect>

export function createCheckboxGroupController<ID extends StableID, Input, Effect>(
  options: CheckboxGroupControllerOptions<ID>,
  host: ChoiceHost<Input, CheckboxGroupEvent<ID>, CheckboxGroupCommand<ID>, Effect>,
): Result<CheckboxGroupController<ID, Input, Effect>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const eligible = choiceEligibility(domain.value, options)
  if (!eligible.ok) return eligible
  const policies: CheckboxGroupPolicies<ID> = Object.freeze({ ...options.policies, eligible: eligible.value })
  return createChoiceController({
    name: 'checkbox group',
    domain: domain.value,
    policies: { ...policies, selectionMode: 'multiple' },
    create: (input) => tryCreateCheckboxGroupState(domain.value, input),
    apply: (state, event: CheckboxGroupEvent<ID>) => applyCheckboxGroupEvent(domain.value, state, event, policies),
    intent: checkboxGroupIntent,
  }, options, host)
}

function isCheckboxGroupEvent<ID extends StableID>(value: unknown): value is CheckboxGroupEvent<ID> {
  const type = typeof value === 'object' && value !== null && 'type' in value ? value.type : value
  return type === 'toggle' || (typeof value === 'object'
    ? type === 'focus'
    : type === 'next' || type === 'previous' || type === 'first' || type === 'last' || type === 'clear')
}
