import type { InteractionStateInput } from './interaction.js'
import {
  applyOpenEvent, tryCreateOpenState, type OpenCommand, type OpenEvent, type OpenState,
} from './internal/state/open.state.js'
import {
  createOpenController, setOpen, type OpenController, type OpenControllerOptions, type OpenHost,
} from './popup-controller.js'
import type { Result } from './shared.js'

export {
  applyOpenEvent as applyDisclosureEvent,
  createOpenState as createDisclosureState,
  tryCreateOpenState as tryCreateDisclosureState,
  type OpenCommand as DisclosureCommand,
  type OpenEvent as DisclosureEvent,
  type OpenState as DisclosureState,
} from './internal/state/open.state.js'

export interface DisclosureControllerOptions extends OpenControllerOptions, Pick<InteractionStateInput, 'readOnly'> {}
export type DisclosureHost<Input> = OpenHost<OpenState, OpenEvent, Input, OpenCommand>
export type DisclosureController<Input = never> = OpenController<OpenState, OpenEvent, Input, OpenCommand>

/**
 * A disclosure without a screen. What it shows is a part of the page, so nobody has to get out of it, and one that is
 * disabled or read-only stays as it is.
 */
export function createDisclosureController<Input = never>(
  options: DisclosureControllerOptions = {},
  host: DisclosureHost<Input> = {},
): Result<DisclosureController<Input>> {
  return createOpenController({
    name: 'disclosure', create: tryCreateOpenState, apply: applyOpenEvent, toEvent: setOpen, intent: () => 'mutate',
  }, options, host)
}
