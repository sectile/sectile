import { unwrap } from './result.js'
import type { InteractionIntent } from './interaction.js'
import type { Result, StableID } from './shared.js'
import type { Tree } from './structures/tree.js'
import { asTransitionRejection, bindCanonicalState, fail, hasCanonicalState, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import {
  applyCascadeChoiceEvent,
  cascadeChoiceIntent,
  enterCascadeChoice,
  getCascadeChoiceColumns,
  getCascadeChoiceValuePath,
  isCascadeChoiceSelectable,
  reconcileCascadeChoiceState,
  restCascadeChoice,
  synchronizeCascadeChoiceState,
  tryCreateCascadeChoiceState,
  type CascadeChoiceErrorProfile,
  type CascadeChoiceState,
  type CascadeControlledParts,
  type CascadeIntentContext,
} from './internal/composites/cascade-choice.composite.js'

export type CascadeSelectEvent<ID extends StableID = StableID> =
  | 'open' | 'close' | 'toggle' | 'next' | 'previous' | 'first' | 'last'
  | 'right' | 'left' | 'select'
  /** Opens a closed popup, and chooses the highlighted item of an open one, as Enter and Space do. */
  | 'activate'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'select'; readonly id: ID }

export type CascadeSelectCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'select-value'; readonly id: ID }
  | { readonly type: 'close-popup' }

export interface CascadeSelectState<ID extends StableID = StableID> {
  readonly open: boolean
  readonly value: ID | null
  readonly highlighted: ID | null
  /** Open branch IDs from the root to the deepest visible column. */
  readonly path: readonly ID[]
}

export interface CascadeSelectStateInput<ID extends StableID = StableID> {
  readonly open?: boolean
  readonly value?: ID | null
  readonly highlighted?: ID | null
  readonly path?: readonly ID[]
}

export interface CascadeSelectPolicies<ID extends StableID = StableID> {
  readonly eligible?: (id: ID) => boolean
  /** Defaults to leaf-only selection. */
  readonly selectable?: (id: ID, leaf: boolean) => boolean
}

export type CascadeSelectEligiblePredicate<ID extends StableID = StableID> = NonNullable<CascadeSelectPolicies<ID>['eligible']>
export type CascadeSelectSelectablePredicate<ID extends StableID = StableID> = NonNullable<CascadeSelectPolicies<ID>['selectable']>

/** The parts that the owner holds, so a proposal cannot change them. */
export interface CascadeSelectControlledParts extends CascadeControlledParts {
  readonly open?: boolean
}

/** What decides whether an event picks a value or only opens, closes or moves. */
export interface CascadeSelectIntentContext<ID extends StableID = StableID> extends CascadeIntentContext<ID> {
  readonly open: boolean
}

export interface CascadeSelectUpdate<ID extends StableID = StableID> {
  readonly state: CascadeSelectState<ID>
  readonly commands: readonly CascadeSelectCommand<ID>[]
}

const errors: CascadeChoiceErrorProfile = Object.freeze({
  label: 'Cascade select',
  valueOutsideTree: 'cascade-select-value-outside-tree',
  highlightOutsideTree: 'cascade-select-highlight-outside-tree',
  pathOutsideTree: 'cascade-select-path-outside-tree',
  leafInPath: 'cascade-select-leaf-in-path',
  invalidPath: 'invalid-cascade-select-path',
  targetUnavailable: 'cascade-select-target-unavailable',
  targetDisabled: 'cascade-select-target-disabled',
  targetUnselectable: 'cascade-select-target-unselectable',
})

export function createCascadeSelectState<ID extends StableID>(
  tree: Tree<ID>,
  input: CascadeSelectStateInput<NoInfer<ID>> = {},
  policies: CascadeSelectPolicies<NoInfer<ID>> = {},
): CascadeSelectState<ID> {
  return unwrap(tryCreateCascadeSelectState(tree, input, policies))
}

/** A popup that starts open is entered as any other opening is, unless the input names a highlight or columns. */
export function tryCreateCascadeSelectState<ID extends StableID>(
  tree: Tree<ID>,
  input: CascadeSelectStateInput<NoInfer<ID>> = {},
  policies: CascadeSelectPolicies<NoInfer<ID>> = {},
): Result<CascadeSelectState<ID>> {
  if (input.open !== undefined && typeof input.open !== 'boolean') return invalidOpen()
  const choice = tryCreateCascadeChoiceState(tree, input, errors)
  if (!choice.ok) return choice
  if (input.open !== true || input.highlighted !== undefined || input.path !== undefined) {
    return ok(selectState(tree, input.open ?? false, choice.value))
  }
  const entered = enterCascadeChoice(tree, choice.value, 1, policies)
  return entered.ok ? ok(selectState(tree, true, entered.value.state)) : entered
}

export function getCascadeSelectColumns<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeSelectState<NoInfer<ID>>,
): readonly (readonly ID[])[] {
  return getCascadeChoiceColumns(tree, state)
}

export function getCascadeSelectValuePath<ID extends StableID>(
  tree: Tree<ID>,
  value: ID | null,
): readonly ID[] {
  return getCascadeChoiceValuePath(tree, value)
}

/** Whether choosing an item picks it. Any other item only opens its column. */
export function isCascadeSelectSelectable<ID extends StableID>(
  tree: Tree<ID>,
  id: ID,
  policies: CascadeSelectPolicies<NoInfer<ID>> = {},
): boolean {
  return isCascadeChoiceSelectable(tree, id, policies)
}

/**
 * Whether an event only opens the popup or moves among the columns, or picks a value. Closing is always
 * allowed, so a control that is disabled while its popup is open does not leave the popup over the page.
 */
export function cascadeSelectIntent<ID extends StableID>(
  tree: Tree<ID>,
  event: CascadeSelectEvent<NoInfer<ID>>,
  context: CascadeSelectIntentContext<ID>,
): InteractionIntent {
  if (event === 'close' || (event === 'toggle' && context.open)) return 'configure'
  if (event === 'open' || event === 'toggle' || (event === 'activate' && !context.open)) return 'navigate'
  return cascadeChoiceIntent(tree, event === 'activate' ? 'select' : event, context)
}

/**
 * A closed popup shows the value, so no event picks another item while it is closed. An arrow key opens
 * it on the highlighted item, on the value, or on the first or last item, and moves only once it is
 * open. Closing puts the highlight and the columns back on the value.
 */
export function applyCascadeSelectEvent<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeSelectState<NoInfer<ID>>,
  event: CascadeSelectEvent<NoInfer<ID>>,
  policies: CascadeSelectPolicies<NoInfer<ID>> = {},
): Result<CascadeSelectUpdate<ID>> {
  if (typeof state.open !== 'boolean' || !hasCanonicalState(tree, state)) {
    const valid = tryCreateCascadeSelectState(tree, state)
    return valid.ok ? applyCascadeSelectEvent(tree, valid.value, event, policies) : asTransitionRejection(valid)
  }
  const { open } = state
  if (event === 'close' || (event === 'toggle' && open)) {
    return open
      ? createMachineUpdate(selectState(tree, false, restCascadeChoice(tree, state)), [{ type: 'close-popup' }])
      : createMachineUpdate(state)
  }
  const opens = event === 'open' || event === 'toggle'
  if (opens && open) return createMachineUpdate(state)
  const picks = event === 'select' || (typeof event === 'object' && event?.type === 'select')
  if (picks && !open) {
    return fail('transition-rejection', 'cascade-select-popup-closed', 'Cascade select can pick an item only while its popup is open.')
  }
  const enters = event === 'activate' || event === 'next' || event === 'previous' || event === 'right' || event === 'left'
  const result = opens || (enters && !open)
    ? enterCascadeChoice(tree, state, event === 'previous' ? -1 : 1, policies)
    : applyCascadeChoiceEvent(tree, state, event === 'activate' ? 'select' : event, policies, errors)
  if (!result.ok) return result
  const { committed, state: choice, commands } = result.value
  const next = open && !committed && choice === state ? state : selectState(tree, !committed, choice)
  return createMachineUpdate<CascadeSelectState<ID>, CascadeSelectCommand<ID>>(
    next, committed ? [...commands, { type: 'close-popup' }] : commands)
}

/**
 * Takes a new value, highlight, open state or tree from the owner. A given highlight wins. An open popup
 * keeps its highlight and its columns, a popup that opens gets a highlight, and a popup that closes, or
 * gets another value while it is closed, puts both back on the value.
 */
export function synchronizeCascadeSelectState<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeSelectState<NoInfer<ID>>,
  input: CascadeSelectStateInput<NoInfer<ID>>,
  policies: CascadeSelectPolicies<NoInfer<ID>> = {},
): Result<CascadeSelectState<ID>> {
  const open = input.open ?? state.open
  if (typeof open !== 'boolean') return invalidOpen()
  const given = synchronizeCascadeChoiceState(tree, state, { ...input, focused: true }, errors)
  if (!given.ok) return given
  let choice = given.value
  if (input.highlighted === undefined && input.path === undefined) {
    if (!open && (state.open || choice.value !== state.value)) choice = restCascadeChoice(tree, choice)
    else if (open && !state.open) {
      const entered = enterCascadeChoice(tree, choice, 1, policies)
      if (!entered.ok) return entered
      choice = entered.value.state
    }
  }
  return ok(open === state.open && choice === state ? state : selectState(tree, open, choice))
}

/** Keeps the parts that the owner holds. A popup that stays open against a request to close keeps its highlight. */
export function reconcileCascadeSelectState<ID extends StableID>(
  tree: Tree<ID>,
  previous: CascadeSelectState<NoInfer<ID>>,
  proposed: CascadeSelectState<NoInfer<ID>>,
  controlled: CascadeSelectControlledParts,
): CascadeSelectState<ID> {
  const open = controlled.open === true ? previous.open : proposed.open
  const stays = open && !proposed.open && proposed.value === previous.value
  const choice = stays ? previous : reconcileCascadeChoiceState(tree, previous, proposed, controlled)
  if (open === proposed.open && choice === proposed) return proposed
  if (open === previous.open && choice === previous) return previous
  return selectState(tree, open, controlled.highlighted !== true && !open && previous.open
    ? restCascadeChoice(tree, choice)
    : choice)
}

function selectState<ID extends StableID>(
  tree: Tree<ID>,
  open: boolean,
  choice: CascadeChoiceState<ID>,
): CascadeSelectState<ID> {
  const { value, highlighted, path } = choice
  return bindCanonicalState(tree, Object.freeze({ open, value, highlighted, path }))
}

function invalidOpen(): Result<never> {
  return fail('construction', 'invalid-cascade-select-open', 'Cascade select open state must be boolean.')
}
