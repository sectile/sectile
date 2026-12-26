import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { createPopoverController, type PopoverControllerOptions, type PopoverEvent, type PopoverState } from '@sectile/core/popover'
import { unwrap } from '@sectile/core/result'
import { connectValueControl, popupKeys, type TerminalUpdateOptions, type TerminalValueConnection } from './scalar/value-control.js'

export interface PopoverOptions extends PopoverControllerOptions, TerminalUpdateOptions {}

export type PopoverOpenChangeHandler = NonNullable<PopoverOptions['onOpenChange']>
export type PopoverInitialFocusHandler = NonNullable<PopoverOptions['onInitialFocus']>
export type PopoverFocusRestoreHandler = NonNullable<PopoverOptions['onFocusRestore']>
export type PopoverUpdateHandler = NonNullable<PopoverOptions['onUpdate']>
export type PopoverConnection = TerminalValueConnection<PopoverState, PopoverEvent, boolean>

export function createPopover(options: PopoverOptions = {}): FacadeConnection<PopoverConnection> {
  return unwrap(tryCreatePopover(options))
}

export function tryCreatePopover(options: PopoverOptions = {}): Result<FacadeConnection<PopoverConnection>> {
  return createFacadeConnection(options, (options) => connectValueControl(createPopoverController(options, popupKeys), options))
}
