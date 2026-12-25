import type { Result } from '@sectile/core'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { SliderConfiguration, SliderControllerOptions } from '@sectile/core/slider'
import { toRangeStep, tryCreateTerminalSlider, type TerminalSliderConnection } from './scalar/range-control.js'

export type { SliderConfiguration, SliderControlledValues, SliderValueChangeDetails } from '@sectile/core/slider'

export interface SliderOptions extends SliderControllerOptions {
  readonly onUpdate?: () => void
}

export type SliderValueChangeHandler = NonNullable<SliderOptions['onValueChange']>
export type SliderUpdateHandler = NonNullable<SliderOptions['onUpdate']>

export interface SliderConnection extends TerminalSliderConnection<SliderConfiguration> {}

export function createSlider(options: SliderOptions): FacadeConnection<SliderConnection> {
  return unwrap(tryCreateSlider(options))
}

export function tryCreateSlider(options: SliderOptions): Result<FacadeConnection<SliderConnection>> {
  return tryCreateTerminalSlider<SliderConfiguration>(options, toRangeStep)
}
