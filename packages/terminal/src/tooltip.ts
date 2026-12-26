import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createTooltipController, type TooltipControllerOptions, type TooltipEvent, type TooltipState } from '@sectile/core/tooltip'
import { connectValueControl, popupKeys, type TerminalUpdateOptions, type TerminalValueConnection } from './scalar/value-control.js'

export interface TooltipOptions extends TooltipControllerOptions, TerminalUpdateOptions {}

export type TooltipOpenChangeHandler = NonNullable<TooltipOptions['onOpenChange']>
export type TooltipUpdateHandler = NonNullable<TooltipOptions['onUpdate']>
export type TooltipConnection = TerminalValueConnection<TooltipState, TooltipEvent, boolean>

export function createTooltip(options: TooltipOptions = {}): FacadeConnection<TooltipConnection> {
  return unwrap(tryCreateTooltip(options))
}

export function tryCreateTooltip(options: TooltipOptions = {}): Result<FacadeConnection<TooltipConnection>> {
  return createFacadeConnection(options, (options) => connectValueControl(createTooltipController(options, popupKeys), options))
}
