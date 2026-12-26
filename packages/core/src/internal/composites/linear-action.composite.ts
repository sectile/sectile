import { unwrap } from '../../result.js'
import type { BoundaryPolicy, Result, StableID } from '../../shared.js'
import type { Sequence } from '../../structures/sequence.js'
import { adoptState, asTransitionRejection, bindCanonicalState, fail, isStableID, ok } from '../kernel/foundation.js'
import { findEligibleFromEdge, movementTarget } from '../kernel/indexed-sequence.js'
import { createMachineUpdate } from '../kernel/machine.js'
import { createCursorState, type CursorState } from '../state/cursor.state.js'

export type LinearActionEvent<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'invoke'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'invoke'; readonly id: ID }

export type LinearActionCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'invoke'; readonly id: ID }

export interface LinearActionState<ID extends StableID = StableID> {
  readonly cursor: CursorState<ID>
}

export interface LinearActionStateInput<ID extends StableID = StableID> {
  readonly current?: ID | null
}

export interface LinearActionPolicies<ID extends StableID = StableID> {
  readonly eligible?: (id: ID) => boolean
  readonly boundary?: BoundaryPolicy
  readonly maxScan?: number
}

export interface LinearActionUpdate<ID extends StableID = StableID> {
  readonly state: LinearActionState<ID>
  readonly commands: readonly LinearActionCommand<ID>[]
}

export function createLinearActionState<ID extends StableID>(
  domain: Sequence<ID>,
  input: LinearActionStateInput<ID> = {},
): LinearActionState<ID> {
  return unwrap(tryCreateLinearActionState(domain, input))
}

export function tryCreateLinearActionState<ID extends StableID>(
  domain: Sequence<ID>,
  input: LinearActionStateInput<ID> = {},
): Result<LinearActionState<ID>> {
  const current = input.current ?? null
  if (current !== null && !domain.contains(current)) {
    return fail(
      'construction',
      'linear-action-cursor-outside-domain',
      'Linear action cursor must exist in the sequence domain.',
      { current },
    )
  }
  return ok(linearActionState(domain, current))
}

export function applyLinearActionEvent<ID extends StableID>(
  domain: Sequence<ID>,
  given: LinearActionState<ID>,
  event: LinearActionEvent<ID>,
  policies: LinearActionPolicies<ID> = {},
): Result<LinearActionUpdate<ID>> {
  const adopted = adoptState(domain, given, () => tryCreateLinearActionState(domain, { current: given.cursor.current }))
  if (!adopted.ok) return adopted
  const state = adopted.value
  if (!isLinearActionEvent(event)) {
    return fail(
      'transition-rejection',
      'invalid-linear-action-event',
      'Linear action event is not part of the accepted vocabulary.',
      { event },
    )
  }
  const boundary = policies.boundary ?? 'stop'
  if (boundary !== 'stop' && boundary !== 'wrap') {
    return fail(
      'transition-rejection',
      'invalid-linear-action-boundary',
      'Linear action boundary must be stop or wrap.',
      { boundary },
    )
  }
  if (policies.eligible !== undefined && typeof policies.eligible !== 'function') {
    return fail(
      'transition-rejection',
      'invalid-eligibility-policy',
      'Linear action eligibility policy must be a function.',
    )
  }
  if (typeof event === 'object' || event === 'invoke') {
    const id = event === 'invoke' ? state.cursor.current : event.id
    if (id === null) return fail('transition-rejection', 'no-cursor', 'Linear action invocation requires a cursor.')
    // The cursor may rest on an action that became unavailable after a person reached it.
    if (!domain.contains(id) || policies.eligible?.(id) === false) {
      return fail(
        'transition-rejection',
        'linear-action-target-unavailable',
        'A linear action must be eligible to be focused or invoked.',
        { id },
      )
    }
    return typeof event === 'object' && event.type === 'focus' ? focus(domain, state, id) : invoke(domain, state, id)
  }
  const direction = event === 'next' || event === 'first' ? 1 : -1
  const target = event === 'first' || event === 'last' || state.cursor.current === null
    ? asTransitionRejection(findEligibleFromEdge(domain, direction, policies))
    : movementTarget(domain.move(state.cursor.current, direction, boundary, policies))
  if (!target.ok) return target
  return target.value === null ? createMachineUpdate(state) : focus(domain, state, target.value)
}

function focus<ID extends StableID>(domain: Sequence<ID>, state: LinearActionState<ID>, id: ID): Result<LinearActionUpdate<ID>> {
  return createMachineUpdate(moveTo(domain, state, id), [{ type: 'focus', id }])
}

function invoke<ID extends StableID>(domain: Sequence<ID>, state: LinearActionState<ID>, id: ID): Result<LinearActionUpdate<ID>> {
  const next = moveTo(domain, state, id)
  return createMachineUpdate(next, next === state ? [{ type: 'invoke', id }] : [{ type: 'focus', id }, { type: 'invoke', id }])
}

function moveTo<ID extends StableID>(domain: Sequence<ID>, state: LinearActionState<ID>, id: ID): LinearActionState<ID> {
  return state.cursor.current === id ? state : linearActionState(domain, id)
}

function linearActionState<ID extends StableID>(domain: Sequence<ID>, current: ID | null): LinearActionState<ID> {
  return bindCanonicalState(domain, Object.freeze({ cursor: createCursorState(current) }))
}

function isLinearActionEvent(value: unknown): value is LinearActionEvent {
  if (typeof value === 'string') {
    return value === 'next'
      || value === 'previous'
      || value === 'first'
      || value === 'last'
      || value === 'invoke'
  }
  return typeof value === 'object' && value !== null
    && 'type' in value && 'id' in value && isStableID(value.id)
    && (value.type === 'focus' || value.type === 'invoke')
}
