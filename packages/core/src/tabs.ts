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
  type LinearChoiceEvent,
  type LinearChoicePolicies,
  type LinearChoiceState,
  type LinearChoiceStateInput,
  type LinearChoiceUpdate,
} from './internal/composites/linear-choice.composite.js'

export type TabsActivationMode = 'manual' | 'automatic'
export type TabsEvent<ID extends StableID = StableID> = LinearChoiceEvent<ID>
export type TabsCommand<ID extends StableID = StableID> = LinearChoiceCommand<ID>
export type { CursorState } from './internal/state/cursor.state.js'
export type { SelectionState } from './internal/state/selection.state.js'
export type TabsState<ID extends StableID = StableID> = LinearChoiceState<ID>
export type TabsStateInput<ID extends StableID = StableID> = LinearChoiceStateInput<ID>
export type TabsUpdate<ID extends StableID = StableID> = LinearChoiceUpdate<ID>

export interface TabsPolicies<ID extends StableID = StableID>
  extends Omit<LinearChoicePolicies<ID>, 'selectionFollowsFocus'> {
  readonly activation?: TabsActivationMode
  /** Whether the arrow keys go round the ends. Defaults to `wrap`; a list of ordered steps sets `stop`. */
  readonly boundary?: BoundaryPolicy
}

export function createTabsState<ID extends StableID>(
  domain: Sequence<ID>,
  input: TabsStateInput<NoInfer<ID>> = {},
): TabsState<ID> {
  return unwrap(tryCreateTabsState(domain, input))
}

export function tryCreateTabsState<ID extends StableID>(
  domain: Sequence<ID>,
  input: TabsStateInput<NoInfer<ID>> = {},
): Result<TabsState<ID>> {
  return createLinearChoiceState(domain, input)
}

export function applyTabsEvent<ID extends StableID>(
  domain: Sequence<ID>,
  state: TabsState<NoInfer<ID>>,
  event: TabsEvent<NoInfer<ID>>,
  policies: TabsPolicies<NoInfer<ID>> = {},
): Result<TabsUpdate<ID>> {
  const activation = policies.activation ?? 'manual'
  if (activation !== 'manual' && activation !== 'automatic') {
    return {
      ok: false,
      error: {
        class: 'transition-rejection',
        code: 'invalid-tabs-activation',
        message: 'Tabs activation must be manual or automatic.',
        details: { activation },
      },
    }
  }
  return applyLinearChoiceEvent(domain, state, event, {
    ...policies,
    boundary: policies.boundary ?? 'wrap',
    selectionFollowsFocus: activation === 'automatic',
  })
}

/** Whether an event only moves among the tabs or may change the chosen tab. */
export function tabsIntent<ID extends StableID>(event: TabsEvent<ID>): InteractionIntent {
  const type = typeof event === 'object' ? event.type : event
  return type === 'select' || type === 'activate' ? 'mutate' : 'navigate'
}

export interface TabsControllerOptions<ID extends StableID = StableID> extends SingleChoiceValueOptions<ID> {
  readonly items: readonly ID[]
  readonly disabled?: boolean
  /** The arrow keys still move among tabs that cannot change. */
  readonly readOnly?: boolean
  readonly policies?: TabsPolicies<ID>
  readonly disabledItems?: readonly ID[]
  /** Runs for a tab that a person activated, after the owner has heard of the new value. */
  readonly onActivate?: (id: ID) => void
}

/** The values of tabs that their owner holds. */
export type TabsControlledValues<ID extends StableID = StableID> = SingleChoiceControlledValues<ID>

/** Tabs without a screen. */
export type TabsController<ID extends StableID, Input, Effect> =
  ChoiceController<ID, TabsEvent<ID>, Input, Effect, TabsControlledValues<ID>>

export function createTabsController<ID extends StableID, Input, Effect>(
  options: TabsControllerOptions<ID>,
  host: ChoiceHost<Input, TabsEvent<ID>, TabsCommand<ID>, Effect>,
): Result<TabsController<ID, Input, Effect>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const eligible = choiceEligibility(domain.value, options)
  if (!eligible.ok) return eligible
  const policies: TabsPolicies<ID> = Object.freeze({
    ...options.policies,
    eligible: eligible.value,
    ...(options.readOnly === true ? { activation: 'manual' as const } : {}),
  })
  return createSingleChoiceController({
    name: 'tabs',
    domain: domain.value,
    policies,
    create: (input) => tryCreateTabsState(domain.value, input),
    apply: (state, event: TabsEvent<ID>) => applyTabsEvent(domain.value, state, event, policies),
    intent: tabsIntent,
    report: ({ type, id }) => { if (type === 'activate') options.onActivate?.(id) },
  }, options, host)
}
