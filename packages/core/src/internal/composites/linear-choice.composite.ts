import type { BoundaryPolicy, Result, StableID } from '../../shared.js'
import type { Sequence } from '../../structures/sequence.js'
import { adoptState, asTransitionRejection, fail, isStableID, ok } from '../kernel/foundation.js'
import { findEligibleFromEdge, movementTarget } from '../kernel/indexed-sequence.js'
import { createMachineUpdate } from '../kernel/machine.js'
import { choiceState, restChoiceCursor, type ChoiceState } from '../state/choice.state.js'
import { createCursorState } from '../state/cursor.state.js'
import {
  createSelectionState,
  selectOne,
  type SelectionSnapshotInput,
} from '../state/selection.state.js'

export type LinearChoiceEvent<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'select'
  | 'activate'
  /** The focus left the control. The next visit enters at the chosen item. */
  | 'leave'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'select'; readonly id: ID }
  | { readonly type: 'activate'; readonly id: ID }

export type LinearChoiceCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'activate'; readonly id: ID }

export type LinearChoiceState<ID extends StableID = StableID> = ChoiceState<ID>

export interface LinearChoiceStateInput<ID extends StableID = StableID>
  extends SelectionSnapshotInput<ID> {
  readonly current?: ID | null
}

export interface LinearChoicePolicies<ID extends StableID = StableID> {
  readonly eligible?: (id: ID) => boolean
  readonly selectionFollowsFocus?: boolean
  readonly boundary?: BoundaryPolicy
  readonly maxScan?: number
}

export interface LinearChoiceUpdate<ID extends StableID = StableID> {
  readonly state: LinearChoiceState<ID>
  readonly commands: readonly LinearChoiceCommand<ID>[]
}

export function createLinearChoiceState<ID extends StableID>(
  domain: Sequence<ID>,
  input: LinearChoiceStateInput<ID> = {},
): Result<LinearChoiceState<ID>> {
  const current = input.current ?? null
  if (current !== null && !domain.contains(current)) {
    return fail(
      'construction',
      'linear-choice-cursor-outside-domain',
      'Linear choice cursor must exist in the sequence domain.',
      { current },
    )
  }
  const selection = createSelectionState(domain, 'single', input)
  if (!selection.ok) return selection
  return ok(choiceState(domain, createCursorState(current), selection.value))
}

export function applyLinearChoiceEvent<ID extends StableID>(
  domain: Sequence<ID>,
  given: LinearChoiceState<ID>,
  event: LinearChoiceEvent<ID>,
  policies: LinearChoicePolicies<ID> = {},
): Result<LinearChoiceUpdate<ID>> {
  // A state that Core made for several choices is well formed, but it is not one choice.
  const adopted = given.selection.size > 1
    ? fail('transition-rejection', 'invalid-selection-cardinality', 'A linear choice must contain at most one identity.', { selectedCount: given.selection.size })
    : adoptState(domain, given, () => createLinearChoiceState(domain, {
        current: given.cursor.current, selected: given.selection.selected, anchor: given.selection.anchor,
      }))
  if (!adopted.ok) return adopted
  const state = adopted.value
  if (!isLinearChoiceEvent(event)) {
    return fail(
      'transition-rejection',
      'invalid-linear-choice-event',
      'Linear choice event is not part of the accepted vocabulary.',
      { event },
    )
  }
  const boundary = policies.boundary ?? 'stop'
  if (boundary !== 'stop' && boundary !== 'wrap') {
    return fail(
      'transition-rejection',
      'invalid-linear-choice-boundary',
      'Linear choice boundary must be stop or wrap.',
      { boundary },
    )
  }
  const follows = policies.selectionFollowsFocus ?? false
  if (typeof follows !== 'boolean') {
    return fail(
      'transition-rejection',
      'invalid-selection-follows-focus',
      'selectionFollowsFocus must be boolean.',
    )
  }
  if (policies.eligible !== undefined && typeof policies.eligible !== 'function') {
    return fail(
      'transition-rejection',
      'invalid-eligibility-policy',
      'Linear choice eligibility policy must be a function.',
    )
  }

  if (event === 'leave') return createMachineUpdate(restChoiceCursor(domain, state, policies.eligible))
  if (event === 'next' || event === 'previous' || event === 'first' || event === 'last') {
    return moveLinearChoice(domain, state, event, boundary, follows, policies)
  }
  const type = typeof event === 'object' ? event.type : event
  const id = typeof event === 'object' ? event.id : state.cursor.current
  if (id === null) {
    return fail(
      'transition-rejection',
      'no-cursor',
      'Linear choice selection requires a cursor.',
    )
  }
  if (!domain.contains(id) || policies.eligible?.(id) === false) return unavailable(id)
  return type === 'focus'
    ? focusTarget(domain, state, id, follows)
    : chooseTarget(domain, state, id, type === 'activate')
}

function moveLinearChoice<ID extends StableID>(
  domain: Sequence<ID>,
  state: LinearChoiceState<ID>,
  event: 'next' | 'previous' | 'first' | 'last',
  boundary: BoundaryPolicy,
  follows: boolean,
  policies: LinearChoicePolicies<ID>,
): Result<LinearChoiceUpdate<ID>> {
  const direction = event === 'next' || event === 'first' ? 1 : -1
  // Without a cursor the chosen item is where the control stands.
  const start = event === 'first' || event === 'last'
    ? null
    : state.cursor.current ?? state.selection.selected[0] ?? null
  const target = start === null
    ? asTransitionRejection(findEligibleFromEdge(domain, direction, policies))
    : movementTarget(domain.move(start, direction, boundary, policies))
  if (!target.ok) return target
  return target.value === null
    ? createMachineUpdate(state)
    : focusTarget(domain, state, target.value, follows)
}

function focusTarget<ID extends StableID>(
  domain: Sequence<ID>,
  state: LinearChoiceState<ID>,
  id: ID,
  follows: boolean,
): Result<LinearChoiceUpdate<ID>> {
  return createMachineUpdate(moveTo(domain, state, id, follows), [{ type: 'focus', id }])
}

function chooseTarget<ID extends StableID>(
  domain: Sequence<ID>,
  state: LinearChoiceState<ID>,
  id: ID,
  activate: boolean,
): Result<LinearChoiceUpdate<ID>> {
  const commands: LinearChoiceCommand<ID>[] = []
  if (state.cursor.current !== id) commands.push({ type: 'focus', id })
  if (activate) commands.push({ type: 'activate', id })
  return createMachineUpdate(moveTo(domain, state, id, true), commands)
}

function moveTo<ID extends StableID>(
  domain: Sequence<ID>,
  state: LinearChoiceState<ID>,
  id: ID,
  select: boolean,
): LinearChoiceState<ID> {
  const selection = select ? selectOne(state.selection, id, domain) : state.selection
  return id === state.cursor.current && selection === state.selection
    ? state
    : choiceState(domain, createCursorState(id), selection)
}

function unavailable<ID extends StableID>(id: ID): Result<never> {
  return fail(
    'transition-rejection',
    'linear-choice-target-unavailable',
    'Linear choice events require an eligible identity in the domain.',
    { id },
  )
}

function isLinearChoiceEvent(value: unknown): value is LinearChoiceEvent {
  if (typeof value === 'string') {
    return value === 'next'
      || value === 'previous'
      || value === 'first'
      || value === 'last'
      || value === 'select'
      || value === 'activate'
      || value === 'leave'
  }
  return typeof value === 'object' && value !== null
    && 'type' in value && 'id' in value && isStableID(value.id)
    && (value.type === 'focus' || value.type === 'select' || value.type === 'activate')
}
