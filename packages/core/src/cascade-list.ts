import { unwrap } from './result.js'
import type { Result, StableID } from './shared.js'
import type { Tree } from './structures/tree.js'
import { ok } from './internal/kernel/foundation.js'
import type { InteractionIntent } from './interaction.js'
import {
  applyCascadeChoiceEvent,
  cascadeChoiceIntent,
  getCascadeChoiceColumns,
  getCascadeChoiceValuePath,
  isCascadeChoiceSelectable,
  reconcileCascadeChoiceState,
  synchronizeCascadeChoiceState,
  tryCreateCascadeChoiceState,
  type CascadeChoiceCommand,
  type CascadeChoiceErrorProfile,
  type CascadeChoiceEvent,
  type CascadeChoicePolicies,
  type CascadeChoiceState,
  type CascadeChoiceStateInput,
  type CascadeChoiceUpdate,
  type CascadeControlledParts,
  type CascadeIntentContext,
  type CascadeOwnerInput,
} from './internal/composites/cascade-choice.composite.js'

export type CascadeListEvent<ID extends StableID = StableID> = CascadeChoiceEvent<ID>
export type CascadeListCommand<ID extends StableID = StableID> = CascadeChoiceCommand<ID>
export type CascadeListState<ID extends StableID = StableID> = CascadeChoiceState<ID>
export type CascadeListStateInput<ID extends StableID = StableID> = CascadeChoiceStateInput<ID>
export type CascadeListPolicies<ID extends StableID = StableID> = CascadeChoicePolicies<ID>
export type CascadeListEligiblePredicate<ID extends StableID = StableID> = NonNullable<CascadeListPolicies<ID>['eligible']>
export type CascadeListSelectablePredicate<ID extends StableID = StableID> = NonNullable<CascadeListPolicies<ID>['selectable']>
export type CascadeListUpdate<ID extends StableID = StableID> = CascadeChoiceUpdate<ID>
export type CascadeListOwnerInput<ID extends StableID = StableID> = CascadeOwnerInput<ID>
export type CascadeListControlledParts = CascadeControlledParts
export type CascadeListIntentContext<ID extends StableID = StableID> = CascadeIntentContext<ID>

const errors: CascadeChoiceErrorProfile = Object.freeze({
  label: 'Cascade list',
  valueOutsideTree: 'cascade-list-value-outside-tree',
  highlightOutsideTree: 'cascade-list-highlight-outside-tree',
  pathOutsideTree: 'cascade-list-path-outside-tree',
  leafInPath: 'cascade-list-leaf-in-path',
  invalidPath: 'invalid-cascade-list-path',
  targetUnavailable: 'cascade-list-target-unavailable',
  targetDisabled: 'cascade-list-target-disabled',
  targetUnselectable: 'cascade-list-target-unselectable',
})

export function createCascadeListState<ID extends StableID>(
  tree: Tree<ID>,
  input: CascadeListStateInput<NoInfer<ID>> = {},
): CascadeListState<ID> {
  return unwrap(tryCreateCascadeListState(tree, input))
}

export function tryCreateCascadeListState<ID extends StableID>(
  tree: Tree<ID>,
  input: CascadeListStateInput<NoInfer<ID>> = {},
): Result<CascadeListState<ID>> {
  return tryCreateCascadeChoiceState(tree, input, errors)
}

export function getCascadeListColumns<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeListState<NoInfer<ID>>,
): readonly (readonly ID[])[] {
  return getCascadeChoiceColumns(tree, state)
}

export function getCascadeListValuePath<ID extends StableID>(
  tree: Tree<ID>,
  value: ID | null,
): readonly ID[] {
  return getCascadeChoiceValuePath(tree, value)
}

export function applyCascadeListEvent<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeListState<NoInfer<ID>>,
  event: CascadeListEvent<NoInfer<ID>>,
  policies: CascadeListPolicies<NoInfer<ID>> = {},
): Result<CascadeListUpdate<ID>> {
  const result = applyCascadeChoiceEvent(tree, state, event, policies, errors)
  if (!result.ok) return result
  return ok(Object.freeze({ state: result.value.state, commands: result.value.commands }))
}

/** Whether choosing an item picks it. Any other item only opens its column. */
export function isCascadeListSelectable<ID extends StableID>(
  tree: Tree<ID>,
  id: ID,
  policies: CascadeListPolicies<NoInfer<ID>> = {},
): boolean {
  return isCascadeChoiceSelectable(tree, id, policies)
}

/** Whether an event only moves among the columns or picks a value. */
export function cascadeListIntent<ID extends StableID>(
  tree: Tree<ID>,
  event: CascadeListEvent<NoInfer<ID>>,
  context: CascadeListIntentContext<ID>,
): InteractionIntent {
  return cascadeChoiceIntent(tree, event, context)
}

/**
 * Takes a new value, highlight, set of columns or tree from the owner. A given highlight wins. A new
 * value takes the highlight unless the list holds the focus. The open columns stay as far as the tree
 * still has them.
 */
export function synchronizeCascadeListState<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeListState<NoInfer<ID>>,
  input: CascadeListOwnerInput<NoInfer<ID>>,
): Result<CascadeListState<ID>> {
  return synchronizeCascadeChoiceState(tree, state, input, errors)
}

/** Keeps the parts that the owner holds, and opens the columns that show the highlighted item. */
export function reconcileCascadeListState<ID extends StableID>(
  tree: Tree<ID>,
  previous: CascadeListState<NoInfer<ID>>,
  proposed: CascadeListState<NoInfer<ID>>,
  controlled: CascadeListControlledParts,
): CascadeListState<ID> {
  return reconcileCascadeChoiceState(tree, previous, proposed, controlled)
}
