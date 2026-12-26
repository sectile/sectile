import { unwrap } from '../../result.js'
import type { Result } from '../../shared.js'
import { fail, ok } from '../kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from '../kernel/machine.js'

export interface OpenState { readonly open: boolean }
export type OpenEvent = 'toggle' | 'open' | 'close' | { readonly type: 'set-open'; readonly open: boolean }
export type OpenCommand = { readonly type: 'open-changed'; readonly open: boolean }

export type LayerDismissReason = 'escape' | 'interact-outside'
/** Every reason an overlay closes. `programmatic` and `ancestor-closed` cannot be refused. */
export type LayerCloseReason = LayerDismissReason | 'focus-leave' | 'close-button' | 'trigger' | 'select' | 'swipe' | 'anchor-hidden' | 'programmatic' | 'ancestor-closed'

/**
 * Whether the focus goes back to where it came from after a close for this reason. A person who moved the focus away
 * keeps it where it is, and a closing ancestor brings back the focus itself.
 */
export function returnsFocus(reason: LayerCloseReason | undefined): boolean {
  return reason !== 'focus-leave' && reason !== 'ancestor-closed'
}

export function createOpenState(open = false): OpenState {
  return unwrap(tryCreateOpenState(open))
}

export function tryCreateOpenState(open = false): Result<OpenState> {
  return typeof open === 'boolean'
    ? ok(Object.freeze({ open }))
    : fail('construction', 'invalid-open-state', 'Open state must be boolean.')
}

/** Whether an event leads to an open state. Null for an event that is not known. */
export function openAfter(open: boolean, event: unknown): boolean | null {
  if (event === 'toggle') return !open
  if (event === 'open' || event === 'close') return event === 'open'
  const given = typeof event === 'object' ? event as { readonly type?: unknown; readonly open?: unknown } | null : null
  return given?.type === 'set-open' && typeof given.open === 'boolean' ? given.open : null
}

export function applyOpenEvent(
  state: OpenState,
  event: OpenEvent,
): Result<MachineUpdate<OpenState, OpenCommand>> {
  if (typeof state.open !== 'boolean') {
    return fail('transition-rejection', 'invalid-open-state', 'Open state must be boolean.')
  }
  const open = openAfter(state.open, event)
  if (open === null) {
    return fail('transition-rejection', 'invalid-open-event', 'Open event is not accepted.')
  }
  return open === state.open
    ? createMachineUpdate(state)
    : createMachineUpdate(Object.freeze({ open }), [{ type: 'open-changed', open }])
}
