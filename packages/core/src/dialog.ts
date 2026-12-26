import { applyPopupEvent, tryCreatePopupState, type PopupEvent } from './internal/composites/popup.composite.js'
import {
  createPopupController, setOpen, type OpenController, type OpenHost, type PopupControllerOptions,
} from './popup-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'

export interface DialogState { readonly open: boolean }
export type DialogEvent = PopupEvent
export type DialogCommand = { readonly type: 'request-initial-focus' } | { readonly type: 'request-focus-restore' }
export interface DialogUpdate { readonly state: DialogState; readonly commands: readonly DialogCommand[] }

export function createDialogState(open = false): DialogState {
  return unwrap(tryCreateDialogState(open))
}

export function tryCreateDialogState(open = false): Result<DialogState> {
  return tryCreatePopupState(open)
}

export function applyDialogEvent(state: DialogState, event: DialogEvent): Result<DialogUpdate> {
  return applyPopupEvent(state, event)
}

export type DialogControllerOptions = PopupControllerOptions
export type DialogHost<Input> = OpenHost<DialogState, DialogEvent, Input, DialogCommand>
export type DialogController<Input> = OpenController<DialogState, DialogEvent, Input, DialogCommand>

/** A dialog without a screen. It can be closed even while it is disabled. */
export function createDialogController<Input>(
  options: DialogControllerOptions,
  host: DialogHost<Input>,
): Result<DialogController<Input>> {
  return createPopupController({
    name: 'dialog', create: tryCreateDialogState, apply: applyDialogEvent, toEvent: setOpen,
  }, options, host)
}
