import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createMultiThumbSliderController,
  type MultiThumbSliderCommand,
  type MultiThumbSliderConfiguration,
  type MultiThumbSliderControlledValues,
  type MultiThumbSliderController,
  type MultiThumbSliderControllerOptions,
  type MultiThumbSliderEvent,
  type MultiThumbSliderState,
  type MultiThumbSliderThumbBounds,
} from '@sectile/core/multi-thumb-slider'
import { unwrap } from '@sectile/core/result'
import { unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalConfiguration } from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'
import { TerminalRangeControl, toRangeStep, type TerminalRangeConnection } from './scalar/range-control.js'

export type { MultiThumbSliderConfiguration, MultiThumbSliderControlledValues } from '@sectile/core/multi-thumb-slider'

export interface MultiThumbSliderOptions<ID extends StableID = StableID> extends MultiThumbSliderControllerOptions<ID> {
  readonly onUpdate?: () => void
}

export type MultiThumbSliderValuesChangeHandler<ID extends StableID = StableID> = NonNullable<MultiThumbSliderOptions<ID>['onValuesChange']>
export type MultiThumbSliderUpdateHandler<ID extends StableID = StableID> = NonNullable<MultiThumbSliderOptions<ID>['onUpdate']>

export interface MultiThumbSliderConnection<ID extends StableID = StableID> extends TerminalRangeConnection<
  MultiThumbSliderEvent<ID>, MultiThumbSliderState<ID>, MultiThumbSliderConfiguration<ID>, MultiThumbSliderControlledValues
> {
  /** How far a thumb can go now. Null for one that the slider does not have. */
  getThumbBounds(id: ID): MultiThumbSliderThumbBounds | null
}

export function createMultiThumbSlider<ID extends StableID>(options: MultiThumbSliderOptions<ID>): FacadeConnection<MultiThumbSliderConnection<ID>> {
  return unwrap(tryCreateMultiThumbSlider(options))
}

export function tryCreateMultiThumbSlider<ID extends StableID>(options: MultiThumbSliderOptions<ID>): Result<FacadeConnection<MultiThumbSliderConnection<ID>>> {
  return createFacadeConnection(options, (connected: MultiThumbSliderOptions<ID>): Result<MultiThumbSliderConnection<ID>> => {
    const terminal: TerminalConfiguration<MultiThumbSliderConfiguration<ID>> = { current: connected }
    const toEvent = (input: TerminalKeyboardInput, state: MultiThumbSliderState<ID>): MultiThumbSliderEvent<ID> | null =>
      toMultiThumbSliderEvent(input, state, terminal.current)
    const controller = createMultiThumbSliderController<ID, TerminalKeyboardInput, MultiThumbSliderCommand<ID>>(connected, {
      toEvent, toEffect: (command) => command, unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalMultiThumbSlider({ ...connected, controller: controller.value }, toEvent, terminal) }
      : controller
  })
}

function toMultiThumbSliderEvent<ID extends StableID>(
  { key, altKey, ctrlKey, shiftKey }: TerminalKeyboardInput,
  { cursor }: MultiThumbSliderState<ID>,
  { thumbs }: MultiThumbSliderConfiguration<ID>,
): MultiThumbSliderEvent<ID> | null {
  if (altKey === true || ctrlKey === true) return null
  if (key === 'tab') {
    // From the last thumb the key goes on to what follows the slider.
    if (cursor.current === thumbs.at(shiftKey === true ? 0 : -1)) return null
    return shiftKey === true ? 'previous-thumb' : 'next-thumb'
  }
  const step = toRangeStep(key)
  return step === 'page-up' || step === 'page-down' ? null : step
}

class TerminalMultiThumbSlider<ID extends StableID>
  extends TerminalRangeControl<
    MultiThumbSliderEvent<ID>, MultiThumbSliderState<ID>, MultiThumbSliderCommand<ID>, MultiThumbSliderConfiguration<ID>,
    MultiThumbSliderControlledValues, MultiThumbSliderController<ID, TerminalKeyboardInput, MultiThumbSliderCommand<ID>>
  >
  implements MultiThumbSliderConnection<ID> {
  public getThumbBounds(id: ID): MultiThumbSliderThumbBounds | null { return this.controller.getThumbBounds(id) }
}
