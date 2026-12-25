import type { Result, StableID } from '../../shared.js'
import { bindCanonicalState, fail, hasCanonicalState, ok } from '../kernel/foundation.js'
import { findEligibleFromEdge, type SequenceView } from '../kernel/indexed-sequence.js'
import { createCursorState, type CursorState } from './cursor.state.js'
import {
  createSelectionState,
  isCanonicalSelectionState,
  reconcileSelection,
  type SelectionMode,
  type SelectionState,
} from './selection.state.js'

/** The cursor and the selection that a choice control keeps over one ordered set of items. */
export interface ChoiceState<ID extends StableID = StableID> {
  readonly cursor: CursorState<ID>
  readonly selection: SelectionState<ID>
}

/** What the owner of a choice control gives. A part that is left out follows the rule of the control. */
export interface ChoiceOwnerInput<ID extends StableID = StableID> {
  /** The chosen items. Leave it out to keep the selection, without the items that are gone. */
  readonly selected?: readonly ID[]
  /** The current item. Leave it out to let the control place its cursor. */
  readonly current?: ID | null
  /** Whether the control holds the focus. The cursor then stays where the person put it. */
  readonly focused?: boolean
}

export interface ChoiceOwnerPolicies<ID extends StableID = StableID> {
  readonly selectionMode?: SelectionMode
  readonly eligible?: (id: ID) => boolean
  readonly maxScan?: number
}

/** The parts that the owner holds, so a proposal cannot change them. */
export interface ChoiceControlledParts {
  readonly selected?: boolean
  readonly current?: boolean
}

export function choiceState<ID extends StableID>(
  domain: SequenceView<ID>,
  cursor: CursorState<ID>,
  selection: SelectionState<ID>,
): ChoiceState<ID> {
  return bindCanonicalState(domain, Object.freeze({ cursor, selection }))
}

/**
 * Takes a new value, a new cursor or a new set of items from the owner.
 *
 * A cursor that is given wins. A newly chosen item of a single choice takes the cursor, because the
 * next visit enters there, unless the control holds the focus. A cursor whose item is gone or cannot
 * be used goes to a chosen item, and to the first item when none is chosen. An empty cursor stays empty.
 */
export function synchronizeChoiceState<ID extends StableID>(
  domain: SequenceView<ID>,
  state: ChoiceState<ID>,
  input: ChoiceOwnerInput<ID> = {},
  policies: ChoiceOwnerPolicies<ID> = {},
): Result<ChoiceState<ID>> {
  const mode = policies.selectionMode ?? 'single'
  const selection = input.selected === undefined
    ? keepSelection(domain, state.selection, mode)
    : takeSelection(domain, state.selection, input.selected, mode)
  if (!selection.ok) return selection
  const current = ownerCursor(domain, state, selection.value, input, policies)
  if (!current.ok) return current
  const cursor = current.value === state.cursor.current ? state.cursor : createCursorState(current.value)
  if (cursor === state.cursor && selection.value === state.selection && hasCanonicalState(domain, state)) {
    return ok(state)
  }
  return ok(choiceState(domain, cursor, selection.value))
}

/** Keeps the parts that the owner holds and takes the others from the proposal. */
export function reconcileChoiceState<ID extends StableID>(
  domain: SequenceView<ID>,
  previous: ChoiceState<ID>,
  proposed: ChoiceState<ID>,
  controlled: ChoiceControlledParts,
): ChoiceState<ID> {
  const cursor = controlled.current === true ? previous.cursor : proposed.cursor
  const selection = controlled.selected === true ? previous.selection : proposed.selection
  if (cursor === proposed.cursor && selection === proposed.selection) return proposed
  if (cursor === previous.cursor && selection === previous.selection) return previous
  return choiceState(domain, cursor, selection)
}

/** Puts the cursor of a single choice back on the chosen item, where the next visit enters. */
export function restChoiceCursor<ID extends StableID>(
  domain: SequenceView<ID>,
  state: ChoiceState<ID>,
  eligible: ((id: ID) => boolean) | undefined,
): ChoiceState<ID> {
  const chosen = firstUsable(domain, state.selection.selected, eligible)
  return chosen === null || chosen === state.cursor.current
    ? state
    : choiceState(domain, createCursorState(chosen), state.selection)
}

/** The first chosen item that can hold the cursor. */
export function firstUsable<ID extends StableID>(
  domain: SequenceView<ID>,
  ids: readonly ID[],
  eligible: ((id: ID) => boolean) | undefined,
): ID | null {
  for (const id of ids) if (domain.contains(id) && eligible?.(id) !== false) return id
  return null
}

function ownerCursor<ID extends StableID>(
  domain: SequenceView<ID>,
  state: ChoiceState<ID>,
  selection: SelectionState<ID>,
  input: ChoiceOwnerInput<ID>,
  policies: ChoiceOwnerPolicies<ID>,
): Result<ID | null> {
  if (input.current !== undefined) {
    return input.current === null || domain.contains(input.current)
      ? ok(input.current)
      : fail(
          'construction',
          'choice-cursor-outside-domain',
          'A given cursor must exist in the sequence domain.',
          { current: input.current },
        )
  }
  const chosen = selection.selected[0]
  if (
    policies.selectionMode !== 'multiple' && input.focused !== true && input.selected !== undefined
    && chosen !== undefined && chosen !== state.selection.selected[0] && policies.eligible?.(chosen) !== false
  ) return ok(chosen)
  const current = state.cursor.current
  if (current === null || firstUsable(domain, [current], policies.eligible) !== null) return ok(current)
  const usable = firstUsable(domain, selection.selected, policies.eligible)
  return usable === null ? findEligibleFromEdge(domain, 1, policies) : ok(usable)
}

/** The selection of an owner that gives none, without the items that are gone. */
export function keepSelection<ID extends StableID>(
  domain: SequenceView<ID>,
  selection: SelectionState<ID>,
  mode: SelectionMode,
): Result<SelectionState<ID>> {
  return mode === 'multiple' && isCanonicalSelectionState(selection, domain)
    ? ok(selection)
    : reconcileSelection(selection, domain, mode)
}

/** The selection that an owner gives. It keeps the anchor and the state itself where it can. */
export function takeSelection<ID extends StableID>(
  domain: SequenceView<ID>,
  previous: SelectionState<ID>,
  selected: readonly ID[],
  mode: SelectionMode,
): Result<SelectionState<ID>> {
  if (
    isCanonicalSelectionState(previous, domain) && (mode === 'multiple' || previous.size <= 1)
    && sameOrder(previous.selected, selected)
  ) return ok(previous)
  const kept = previous.anchor !== null && domain.contains(previous.anchor) ? previous.anchor : null
  return createSelectionState(domain, mode, {
    selected,
    anchor: mode === 'multiple' || previous.selected[0] === selected[0] ? kept : singleAnchor(domain, selected),
  })
}

/** An item outside the items is refused as a selection, not as an anchor. */
function singleAnchor<ID extends StableID>(domain: SequenceView<ID>, selected: readonly ID[]): ID | null {
  return selected[0] !== undefined && domain.contains(selected[0]) ? selected[0] : null
}

function sameOrder<ID extends StableID>(left: readonly ID[], right: readonly ID[]): boolean {
  return left === right || (left.length === right.length && left.every((id, index) => id === right[index]))
}
