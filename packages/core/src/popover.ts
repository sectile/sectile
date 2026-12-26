import { applyPopupEvent, tryCreatePopupState, type PopupEvent } from './internal/composites/popup.composite.js'
import {
  createPopupController, setOpen, type OpenController, type OpenHost, type PopupControllerOptions,
} from './popup-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'

export interface PopoverState { readonly open: boolean }
export type PopoverEvent = PopupEvent
export type PopoverCommand = { readonly type: 'request-initial-focus' } | { readonly type: 'request-focus-restore' }
export interface PopoverUpdate { readonly state: PopoverState; readonly commands: readonly PopoverCommand[] }

export function createPopoverState(open = false): PopoverState {
  return unwrap(tryCreatePopoverState(open))
}

export function tryCreatePopoverState(open = false): Result<PopoverState> {
  return tryCreatePopupState(open)
}

export function applyPopoverEvent(state: PopoverState, event: PopoverEvent): Result<PopoverUpdate> {
  return applyPopupEvent(state, event)
}

export type PopoverControllerOptions = PopupControllerOptions
export type PopoverHost<Input> = OpenHost<PopoverState, PopoverEvent, Input, PopoverCommand>
export type PopoverController<Input> = OpenController<PopoverState, PopoverEvent, Input, PopoverCommand>

/** A popover without a screen. It can be closed even while it is disabled. */
export function createPopoverController<Input>(
  options: PopoverControllerOptions,
  host: PopoverHost<Input>,
): Result<PopoverController<Input>> {
  return createPopupController({
    name: 'popover', create: tryCreatePopoverState, apply: applyPopoverEvent, toEvent: setOpen,
  }, options, host)
}
