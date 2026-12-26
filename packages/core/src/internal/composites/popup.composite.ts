import type { Result } from '../../shared.js'
import { fail, ok } from '../kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from '../kernel/machine.js'
import { openAfter, returnsFocus, type LayerCloseReason, type OpenEvent } from '../state/open.state.js'

interface PopupState { readonly open: boolean }

export type PopupEvent =
  | Extract<OpenEvent, string>
  /** `reason` says why it closes. The focus goes back by it. */
  | { readonly type: 'set-open'; readonly open: boolean; readonly reason?: LayerCloseReason }

export type PopupCommand =
  /** It is open, so the focus goes into it. */
  | { readonly type: 'request-initial-focus' }
  /** It is closed, so the focus goes back to where it came from. */
  | { readonly type: 'request-focus-restore' }

export function tryCreatePopupState(open = false): Result<PopupState> {
  return typeof open === 'boolean'
    ? ok(Object.freeze({ open }))
    : fail('construction', 'invalid-popup-state', 'Popup open state must be boolean.')
}

export function applyPopupEvent(state: PopupState, event: PopupEvent): Result<MachineUpdate<PopupState, PopupCommand>> {
  if (typeof state.open !== 'boolean') return fail('transition-rejection', 'invalid-popup-state', 'Popup open state must be boolean.')
  const open = openAfter(state.open, event)
  if (open === null) return fail('transition-rejection', 'invalid-popup-event', 'Popup event is not accepted.')
  if (open === state.open) return createMachineUpdate(state)
  const reason = typeof event === 'object' ? event.reason : undefined
  return createMachineUpdate(
    Object.freeze({ open }),
    open ? [{ type: 'request-initial-focus' }] : returnsFocus(reason) ? [{ type: 'request-focus-restore' }] : [],
  )
}
