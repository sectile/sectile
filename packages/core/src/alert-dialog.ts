import { applyPopupEvent, tryCreatePopupState, type PopupEvent } from './internal/composites/popup.composite.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import {
  createPopupController, setOpen, type AlertControllerOptions, type OpenController, type OpenHost,
} from './popup-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'

export interface AlertDialogState { readonly open: boolean }
export type AlertDialogEvent = PopupEvent
export type AlertDialogCommand =
  | { readonly type: 'request-initial-focus' }
  | { readonly type: 'request-focus-restore' }
  | { readonly type: 'announce-alert' }
export interface AlertDialogUpdate { readonly state: AlertDialogState; readonly commands: readonly AlertDialogCommand[] }

export function createAlertDialogState(open = false): AlertDialogState {
  return unwrap(tryCreateAlertDialogState(open))
}

export function tryCreateAlertDialogState(open = false): Result<AlertDialogState> {
  return tryCreatePopupState(open)
}

export function applyAlertDialogEvent(state: AlertDialogState, event: AlertDialogEvent): Result<AlertDialogUpdate> {
  const update = applyPopupEvent(state, event)
  if (!update.ok || update.value.state === state || !update.value.state.open) return update
  return createMachineUpdate<AlertDialogState, AlertDialogCommand>(
    update.value.state, [...update.value.commands, { type: 'announce-alert' }],
  )
}

export type AlertDialogControllerOptions = AlertControllerOptions
export type AlertDialogHost<Input> = OpenHost<AlertDialogState, AlertDialogEvent, Input, AlertDialogCommand>
export type AlertDialogController<Input> = OpenController<AlertDialogState, AlertDialogEvent, Input, AlertDialogCommand>

/** An alert dialog without a screen. It can be closed even while it is disabled. */
export function createAlertDialogController<Input>(
  options: AlertDialogControllerOptions,
  host: AlertDialogHost<Input>,
): Result<AlertDialogController<Input>> {
  return createPopupController({
    name: 'alert dialog', create: tryCreateAlertDialogState, apply: applyAlertDialogEvent, toEvent: setOpen,
  }, options, host)
}
