import {
  applyOpenEvent, tryCreateOpenState, type OpenCommand, type OpenEvent, type OpenState,
} from './internal/state/open.state.js'
import {
  createOpenController, setOpen, type OpenController, type OpenControllerOptions, type OpenHost,
} from './popup-controller.js'
import type { Result } from './shared.js'

export {
  applyOpenEvent as applyTooltipEvent,
  createOpenState as createTooltipState,
  tryCreateOpenState as tryCreateTooltipState,
  type OpenCommand as TooltipCommand,
  type OpenEvent as TooltipEvent,
  type OpenState as TooltipState,
} from './internal/state/open.state.js'

export type TooltipControllerOptions = OpenControllerOptions
export type TooltipHost<Input> = OpenHost<OpenState, OpenEvent, Input, OpenCommand>
export type TooltipController<Input> = OpenController<OpenState, OpenEvent, Input, OpenCommand>

/** A tooltip without a screen. It can be closed even while it is disabled. */
export function createTooltipController<Input>(
  options: TooltipControllerOptions,
  host: TooltipHost<Input>,
): Result<TooltipController<Input>> {
  return createOpenController({ name: 'tooltip', create: tryCreateOpenState, apply: applyOpenEvent, toEvent: setOpen }, options, host)
}
