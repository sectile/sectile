import type { StableID } from '../../../shared.js'
import type { AccordionCommand, AccordionEvent, AccordionPolicies } from '../../../accordion.js'

/** The current header and the open sections in the order of the items, written without the shared choice machine. */
export interface ReferenceAccordionState<ID extends StableID> {
  readonly current: ID | null
  readonly open: readonly ID[]
}

export type ReferenceAccordionResult<ID extends StableID> =
  | { readonly ok: true; readonly state: ReferenceAccordionState<ID>; readonly commands: readonly AccordionCommand<ID>[] }
  | { readonly ok: false; readonly code: 'no-cursor' | 'listbox-target-unavailable' }

export function applyReferenceAccordionEvent<ID extends StableID>(
  ids: readonly ID[],
  state: ReferenceAccordionState<ID>,
  event: AccordionEvent<ID>,
  policies: AccordionPolicies<ID> = {},
): ReferenceAccordionResult<ID> {
  if (event === 'next' || event === 'previous' || event === 'first' || event === 'last') {
    const target = move(ids, state, event, policies)
    return target === null
      ? { ok: true, state, commands: [] }
      : { ok: true, state: { ...state, current: target }, commands: [{ type: 'focus', id: target }] }
  }
  const target = event === 'toggle' ? state.current : event.id
  if (target === null) return { ok: false, code: 'no-cursor' }
  if (!usable(ids, target, policies)) return { ok: false, code: 'listbox-target-unavailable' }
  if (event !== 'toggle' && event.type === 'focus') {
    return { ok: true, state: { ...state, current: target }, commands: [{ type: 'focus', id: target }] }
  }
  const isOpen = state.open.includes(target)
  const wanted = event !== 'toggle' && event.type === 'set-open' ? event.open : !isOpen
  const last = policies.collapsible === false && state.open.length === 1
  const open = wanted === isOpen || (!wanted && last)
    ? state.open
    : ids.filter((id) => id === target ? wanted : policies.expansion === 'multiple' && state.open.includes(id))
  if (event !== 'toggle' && event.type === 'set-open') return { ok: true, state: { ...state, open }, commands: [] }
  return {
    ok: true,
    state: { current: target, open },
    commands: event === 'toggle' ? [] : [{ type: 'focus', id: target }],
  }
}

function move<ID extends StableID>(
  ids: readonly ID[],
  { current, open }: ReferenceAccordionState<ID>,
  event: 'next' | 'previous' | 'first' | 'last',
  policies: AccordionPolicies<ID>,
): ID | null {
  const forward = event === 'next' || event === 'first'
  const ordered = forward ? ids : [...ids].reverse()
  const candidates = (list: readonly ID[]): ID | null => list.find((id) => usable(ids, id, policies)) ?? null
  if (event === 'first' || event === 'last') return candidates(ordered)
  if (current === null) return candidates(open) ?? candidates(ordered)
  const position = ordered.indexOf(current)
  const after = ordered.slice(position + 1)
  return candidates(policies.boundary === 'wrap' ? [...after, ...ordered.slice(0, position)] : after)
}

function usable<ID extends StableID>(ids: readonly ID[], id: ID, policies: AccordionPolicies<ID>): boolean {
  return ids.includes(id) && policies.eligible?.(id) !== false
}
