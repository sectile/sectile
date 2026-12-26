import { unwrap } from './result.js'
import type { InteractionIntent } from './interaction.js'
import type { Result, StableID } from './shared.js'
import type { Sequence } from './structures/sequence.js'
import { asTransitionRejection, fail, hasCanonicalState, ok } from './internal/kernel/foundation.js'
import { findEligibleFromEdge } from './internal/kernel/indexed-sequence.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import { choiceState, firstUsable, synchronizeChoiceState } from './internal/state/choice.state.js'
import { createCursorState } from './internal/state/cursor.state.js'
import {
  applyLinearChoiceEvent,
  createLinearChoiceState,
  type LinearChoicePolicies,
  type LinearChoiceState,
} from './internal/composites/linear-choice.composite.js'

export type SelectEvent<ID extends StableID = StableID> =
  | 'open' | 'close' | 'toggle' | 'next' | 'previous' | 'first' | 'last' | 'select'
  /** Opens a closed popup, and chooses the current item of an open one, as Enter and Space do. */
  | 'activate'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'select'; readonly id: ID }
export type SelectCommand<ID extends StableID = StableID> = { readonly type: 'focus'; readonly id: ID } | { readonly type: 'close-popup' }
export type { LinearChoiceState } from './internal/composites/linear-choice.composite.js'
export type { CursorState } from './internal/state/cursor.state.js'
export type { SelectionState } from './internal/state/selection.state.js'
export interface SelectState<ID extends StableID = StableID> { readonly open: boolean; readonly choice: LinearChoiceState<ID> }
export interface SelectStateInput<ID extends StableID = StableID> { readonly open?: boolean; readonly value?: ID | null; readonly current?: ID | null }
export type SelectPolicies<ID extends StableID = StableID> = Omit<LinearChoicePolicies<ID>, 'selectionFollowsFocus'>
export interface SelectUpdate<ID extends StableID = StableID> { readonly state: SelectState<ID>; readonly commands: readonly SelectCommand<ID>[] }
/** The parts that the owner holds, so a proposal cannot change them. */
export interface SelectControlledParts { readonly open?: boolean; readonly value?: boolean; readonly current?: boolean }

export function createSelectState<ID extends StableID>(domain: Sequence<ID>, input: SelectStateInput<NoInfer<ID>> = {}, policies: SelectPolicies<NoInfer<ID>> = {}): SelectState<ID> {
  return unwrap(tryCreateSelectState(domain, input, policies))
}

/** A popup that starts open is entered as any other opening is, unless the input names a cursor. */
export function tryCreateSelectState<ID extends StableID>(domain: Sequence<ID>, input: SelectStateInput<NoInfer<ID>> = {}, policies: SelectPolicies<NoInfer<ID>> = {}): Result<SelectState<ID>> {
  if (input.open !== undefined && typeof input.open !== 'boolean') return fail('construction', 'invalid-select-open', 'Select open state must be boolean.')
  const choice = createLinearChoiceState(domain, { selected: input.value === undefined || input.value === null ? [] : [input.value], current: input.current === undefined ? input.value ?? null : input.current })
  if (!choice.ok) return choice
  if (input.open !== true || input.current !== undefined) return ok(selectState(input.open ?? false, choice.value))
  const entered = enterSelect(domain, choice.value, 1, policies)
  return entered.ok ? ok(entered.value.state) : entered
}

/**
 * A closed popup shows the value, so no event picks another item while it is closed. An arrow key opens
 * it on the current item, on the value, or on the first or last item, and moves only once it is open.
 * Closing puts the cursor back on the value.
 */
export function applySelectEvent<ID extends StableID>(domain: Sequence<ID>, state: SelectState<NoInfer<ID>>, event: SelectEvent<NoInfer<ID>>, policies: SelectPolicies<NoInfer<ID>> = {}): Result<SelectUpdate<ID>> {
  if (typeof state.open !== 'boolean' || !hasCanonicalState(domain, state.choice)) {
    const valid = tryCreateSelectState(domain, { open: state.open, value: state.choice.selection.selected[0] ?? null, current: state.choice.cursor.current })
    return valid.ok ? applySelectEvent(domain, valid.value, event, policies) : asTransitionRejection(valid)
  }
  const { open, choice } = state
  if (event === 'close' || (event === 'toggle' && open)) {
    return open ? createMachineUpdate(selectState(false, restOnValue(domain, choice)), [{ type: 'close-popup' }]) : createMachineUpdate(state)
  }
  if (event === 'open' || event === 'toggle') return open ? createMachineUpdate(state) : enterSelect(domain, choice, 1, policies)
  const moves = event === 'next' || event === 'previous'
  if (event === 'activate' ? !open : moves && (!open || choice.cursor.current === null)) {
    return enterSelect(domain, choice, event === 'previous' ? -1 : 1, policies)
  }
  const picks = event === 'activate' || event === 'select' || (typeof event === 'object' && event?.type === 'select')
  if (picks && !open) return fail('transition-rejection', 'select-popup-closed', 'Select can pick an item only while its popup is open.')
  const result = applyLinearChoiceEvent(domain, choice, event === 'activate' ? 'select' : event, { ...policies, selectionFollowsFocus: false })
  if (!result.ok) return result
  return picks
    ? createMachineUpdate(selectState(false, result.value.state), [{ type: 'close-popup' }])
    : createMachineUpdate(open && result.value.state === choice ? state : selectState(true, result.value.state), result.value.commands as readonly SelectCommand<ID>[])
}

/**
 * Whether an event only opens the popup or moves in it, or picks a value. Closing is always allowed, so a
 * control that is disabled while its popup is open does not leave the popup over the page.
 */
export function selectIntent<ID extends StableID>(event: SelectEvent<ID>, state: Pick<SelectState<ID>, 'open'>): InteractionIntent {
  if (event === 'close' || (event === 'toggle' && state.open)) return 'configure'
  return event === 'select' || (event === 'activate' && state.open) || (typeof event === 'object' && event.type === 'select') ? 'mutate' : 'navigate'
}

/**
 * Takes a new value, cursor, open state or set of items from the owner. A given cursor wins. An open
 * popup keeps its cursor, a popup that opens gets one, and a popup that closes, or gets another value
 * while it is closed, puts its cursor on the value.
 */
export function synchronizeSelectState<ID extends StableID>(domain: Sequence<ID>, state: SelectState<NoInfer<ID>>, input: SelectStateInput<NoInfer<ID>>, policies: SelectPolicies<NoInfer<ID>> = {}): Result<SelectState<ID>> {
  const open = input.open ?? state.open
  if (typeof open !== 'boolean') return fail('construction', 'invalid-select-open', 'Select open state must be boolean.')
  const given = synchronizeChoiceState(domain, state.choice, {
    ...(input.value === undefined ? {} : { selected: input.value === null ? [] : [input.value] }),
    ...(input.current === undefined ? {} : { current: input.current }),
    focused: true,
  }, policies)
  if (!given.ok) return given
  let choice = given.value
  if (input.current === undefined) {
    const changed = choice.selection.selected[0] !== state.choice.selection.selected[0]
    if (!open && (state.open || changed)) choice = restOnValue(domain, choice)
    else if (open && !state.open) {
      const entered = enterSelect(domain, choice, 1, policies)
      if (!entered.ok) return entered
      choice = entered.value.state.choice
    }
  }
  return ok(open === state.open && choice === state.choice ? state : selectState(open, choice))
}

/** Keeps the parts that the owner holds. A popup that stays open against a request to close keeps its cursor. */
export function reconcileSelectState<ID extends StableID>(domain: Sequence<ID>, previous: SelectState<NoInfer<ID>>, proposed: SelectState<NoInfer<ID>>, controlled: SelectControlledParts): SelectState<ID> {
  const open = controlled.open === true ? previous.open : proposed.open
  const { selection } = controlled.value === true ? previous.choice : proposed.choice
  const picked = proposed.choice.selection.selected[0] !== previous.choice.selection.selected[0]
  const cursor = controlled.current === true || (open && !proposed.open && !picked) ? previous.choice.cursor : proposed.choice.cursor
  if (open === proposed.open && selection === proposed.choice.selection && cursor === proposed.choice.cursor) return proposed
  if (open === previous.open && selection === previous.choice.selection && cursor === previous.choice.cursor) return previous
  const choice = choiceState(domain, cursor, selection)
  return selectState(open, controlled.current !== true && !open && previous.open ? restOnValue(domain, choice) : choice)
}

function selectState<ID extends StableID>(open: boolean, choice: LinearChoiceState<ID>): SelectState<ID> {
  return Object.freeze({ open, choice })
}

function restOnValue<ID extends StableID>(domain: Sequence<ID>, choice: LinearChoiceState<ID>): LinearChoiceState<ID> {
  const value = choice.selection.selected[0] ?? null
  return value === choice.cursor.current ? choice : choiceState(domain, createCursorState(value), choice.selection)
}

function enterSelect<ID extends StableID>(domain: Sequence<ID>, choice: LinearChoiceState<ID>, direction: -1 | 1, policies: SelectPolicies<ID>): Result<SelectUpdate<ID>> {
  const { current } = choice.cursor
  let target = firstUsable(domain, current === null ? choice.selection.selected : [current, ...choice.selection.selected], policies.eligible)
  if (target === null) {
    const edge = asTransitionRejection(findEligibleFromEdge(domain, direction, policies))
    if (!edge.ok) return edge
    target = edge.value
  }
  return createMachineUpdate(
    selectState(true, target === current ? choice : choiceState(domain, createCursorState(target), choice.selection)),
    target === null ? [] : [{ type: 'focus', id: target }],
  )
}
