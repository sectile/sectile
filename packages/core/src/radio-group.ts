import { unwrap } from './result.js'
import type { InteractionIntent } from './interaction.js'
import type { BoundaryPolicy, Result, StableID } from './shared.js'
import {
  choiceEligibility,
  createSingleChoiceController,
  type ChoiceController,
  type ChoiceHost,
  type SingleChoiceControlledValues,
  type SingleChoiceValueOptions,
} from './choice-controller.js'
import { tryCreateSequence, type Sequence } from './structures/sequence.js'
import {
  applyLinearChoiceEvent,
  createLinearChoiceState,
  type LinearChoiceCommand,
  type LinearChoicePolicies,
  type LinearChoiceState,
  type LinearChoiceStateInput,
  type LinearChoiceUpdate,
} from './internal/composites/linear-choice.composite.js'

export type RadioGroupEvent<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'check'
  /** The focus left the group. The next visit enters at the checked item. */
  | 'leave'
  /** The focus landed on an item. This does not check it. */
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'check'; readonly id: ID }

export type RadioGroupCommand<ID extends StableID = StableID> =
  Extract<LinearChoiceCommand<ID>, { readonly type: 'focus' }>
export type { CursorState } from './internal/state/cursor.state.js'
export type { SelectionState } from './internal/state/selection.state.js'
export type RadioGroupState<ID extends StableID = StableID> = LinearChoiceState<ID>
export type RadioGroupStateInput<ID extends StableID = StableID> = LinearChoiceStateInput<ID>
export type RadioGroupUpdate<ID extends StableID = StableID> =
  Omit<LinearChoiceUpdate<ID>, 'commands'>
  & { readonly commands: readonly RadioGroupCommand<ID>[] }
export interface RadioGroupPolicies<ID extends StableID = StableID> extends LinearChoicePolicies<ID> {
  /** Whether an arrow key also checks the item it reaches. Defaults to `true`; a read-only group sets `false`. */
  readonly selectionFollowsFocus?: boolean
  /** Whether the arrow keys go round the ends. Defaults to `wrap`. */
  readonly boundary?: BoundaryPolicy
}

export function createRadioGroupState<ID extends StableID>(
  domain: Sequence<ID>,
  input: RadioGroupStateInput<NoInfer<ID>> = {},
): RadioGroupState<ID> {
  return unwrap(tryCreateRadioGroupState(domain, input))
}

export function tryCreateRadioGroupState<ID extends StableID>(
  domain: Sequence<ID>,
  input: RadioGroupStateInput<NoInfer<ID>> = {},
): Result<RadioGroupState<ID>> {
  return createLinearChoiceState(domain, input)
}

export function applyRadioGroupEvent<ID extends StableID>(
  domain: Sequence<ID>,
  state: RadioGroupState<NoInfer<ID>>,
  event: RadioGroupEvent<NoInfer<ID>>,
  policies: RadioGroupPolicies<NoInfer<ID>> = {},
): Result<RadioGroupUpdate<ID>> {
  const mapped = typeof event === 'object' && event !== null
    ? event.type === 'check' ? { type: 'select' as const, id: event.id } : event
    : event === 'check' ? 'select' as const : event
  const result = applyLinearChoiceEvent(domain, state, mapped, {
    ...policies,
    boundary: policies.boundary ?? 'wrap',
    selectionFollowsFocus: typeof event !== 'object' && (policies.selectionFollowsFocus ?? true),
  })
  return result as Result<RadioGroupUpdate<ID>>
}

/** Whether an event only moves in the group or may change what is checked. */
export function radioGroupIntent<ID extends StableID>(event: RadioGroupEvent<ID>): InteractionIntent {
  return event === 'check' || (typeof event === 'object' && event.type === 'check') ? 'mutate' : 'navigate'
}

export interface RadioGroupControllerOptions<ID extends StableID = StableID> extends SingleChoiceValueOptions<ID> {
  readonly items: readonly ID[]
  readonly disabled?: boolean
  /** The arrow keys still move through a group that cannot change. */
  readonly readOnly?: boolean
  readonly policies?: RadioGroupPolicies<ID>
  readonly disabledItems?: readonly ID[]
}

/** The values of a radio group that its owner holds. */
export type RadioGroupControlledValues<ID extends StableID = StableID> = SingleChoiceControlledValues<ID>

/** A radio group without a screen. */
export type RadioGroupController<ID extends StableID, Input, Effect> =
  ChoiceController<ID, RadioGroupEvent<ID>, Input, Effect, RadioGroupControlledValues<ID>>

export function createRadioGroupController<ID extends StableID, Input, Effect>(
  options: RadioGroupControllerOptions<ID>,
  host: ChoiceHost<Input, RadioGroupEvent<ID>, RadioGroupCommand<ID>, Effect>,
): Result<RadioGroupController<ID, Input, Effect>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const eligible = choiceEligibility(domain.value, options)
  if (!eligible.ok) return eligible
  const policies: RadioGroupPolicies<ID> = Object.freeze({
    ...options.policies,
    eligible: eligible.value,
    ...(options.readOnly === true ? { selectionFollowsFocus: false } : {}),
  })
  return createSingleChoiceController({
    name: 'radio group',
    domain: domain.value,
    policies,
    create: (input) => tryCreateRadioGroupState(domain.value, input),
    apply: (state, event: RadioGroupEvent<ID>) => applyRadioGroupEvent(domain.value, state, event, policies),
    intent: radioGroupIntent,
  }, options, host)
}
