/** Controls whose value lies on a range, such as sliders and spin buttons. */
import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { QuantizedRange } from '@sectile/core/range'
import {
  createSliderController,
  type SliderConfiguration,
  type SliderControlledValues,
  type SliderControllerOptions,
  type SliderEvent,
  type SliderState,
  type SliderStep,
} from '@sectile/core/slider'
import { unsupportedKey } from '../choice/terminal-choice.js'
import {
  TerminalConfiguredControl,
  type TerminalConfiguration,
  type TerminalConfiguredConnection,
  type TerminalConfiguredController,
} from '../composite/terminal-control.js'
import type { TerminalKeyboardInput } from '../keyboard.js'

export interface TerminalRangeConnection<Event, State, Configuration, Values>
  extends TerminalConfiguredConnection<Event, State, Configuration, Values> {
  /** The range that is in place now. */
  readonly range: QuantizedRange
}

export class TerminalRangeControl<
  Event, State, Effect, Configuration, Values,
  Controller extends TerminalConfiguredController<Event, State, Effect, Configuration, Values> & { readonly range: QuantizedRange },
> extends TerminalConfiguredControl<Event, State, Effect, Configuration, Values, Controller>
  implements TerminalRangeConnection<Event, State, Configuration, Values> {
  public get range(): QuantizedRange { return this.controller.range }
}

/** Both the slider and the window splitter, which differ in what the keys do. */
export type TerminalSliderConnection<Configuration extends SliderConfiguration> =
  TerminalRangeConnection<SliderEvent, SliderState, Configuration, SliderControlledValues>

export function tryCreateTerminalSlider<Configuration extends SliderConfiguration>(
  options: Configuration & SliderControllerOptions & { readonly onUpdate?: () => void },
  toStep: (key: string, configuration: Configuration) => SliderStep | null,
): Result<FacadeConnection<TerminalSliderConnection<Configuration>>> {
  return createFacadeConnection(options, (connected: typeof options): Result<TerminalSliderConnection<Configuration>> => {
    const terminal: TerminalConfiguration<Configuration> = { current: connected }
    const toEvent = ({ key, altKey, ctrlKey }: TerminalKeyboardInput): SliderStep | null =>
      altKey === true || ctrlKey === true ? null : toStep(key, terminal.current)
    const controller = createSliderController<TerminalKeyboardInput>(connected, {
      toEvent, toEffect: (command) => command, unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalRangeControl({ ...connected, controller: controller.value }, toEvent, terminal) }
      : controller
  })
}

/** What a key does where the values grow to the right and upwards. */
export function toRangeStep(key: string): SliderStep | null {
  if (key === 'right' || key === 'up') return 'increment'
  if (key === 'left' || key === 'down') return 'decrement'
  return key === 'page-up' || key === 'page-down' || key === 'home' || key === 'end' ? key : null
}
