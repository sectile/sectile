import type { InteractionStateInput } from './interaction.js'
import {
  applySliderEvent,
  createSliderState,
  synchronizeSliderState,
  tryRangeSetup,
  type RangeSetup,
  type SliderEvent,
  type SliderState,
} from './internal/composites/slider.composite.js'
import { sameDecimal } from './internal/kernel/bounded-scalar.js'
import { ok } from './internal/kernel/foundation.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
} from './owned-controller.js'
import type { Result } from './shared.js'
import type { BoundedRangeInput, QuantizedRange } from './structures/range.js'

export {
  applySliderEvent,
  createSliderState,
  tryCreateSliderState,
  type SliderEvent,
  type SliderState,
  type SliderStep,
  type SliderUpdate,
} from './internal/composites/slider.composite.js'

/** What an owner can change while the control is in use. What it leaves out takes its default. */
export interface SliderConfiguration extends BoundedRangeInput, InteractionStateInput {
  /** How many steps a page has. Defaults to ten. */
  readonly page?: number
}

/**
 * What the owner holds now, as decimal text. The value is given exactly when the control was created with it. One that
 * is no value of the range has the nearest one take its place, and the owner hears which.
 */
export interface SliderControlledValues { readonly value?: string }

export interface SliderValueChangeDetails { readonly value: string; readonly previousValue: string }

export interface SliderControllerOptions extends SliderConfiguration, SliderControlledValues {
  /** The value at the start. Defaults to the lower bound. */
  readonly defaultValue?: string
  readonly onValueChange?: (change: SliderValueChangeDetails) => void
}

/** A slider without a screen. */
export interface SliderController<Input> extends ConfiguredController<
  SliderConfiguration, SliderState, SliderEvent, Input, never, SliderControlledValues
> {
  /** The range that is in place now. */
  readonly range: QuantizedRange
}

export function createSliderController<Input>(
  options: SliderControllerOptions,
  host: ControlHost<Input, SliderEvent, never, never, SliderState>,
): Result<SliderController<Input>> {
  const { value, defaultValue } = options
  const controlled = value !== undefined
  const created: Result<ConfiguredRuntime<
    SliderConfiguration, RangeSetup, SliderState, SliderEvent, Input, never, SliderControlledValues
  >> = createConfiguredController<
    SliderConfiguration, RangeSetup, SliderState, SliderEvent, never, Input, never, SliderControlledValues
  >({
    name: 'slider',
    prepare: tryRangeSetup,
    create: ({ range }) => synchronizeSliderState(range, createSliderState(range), value ?? defaultValue),
    values: {
      value: {
        controlled,
        read: (state) => state.value,
        same: sameDecimal,
        notify: (next, previousValue) => { options.onValueChange?.(Object.freeze({ value: next, previousValue })) },
        yields: true,
      },
    },
    intent: () => 'mutate',
    apply: ({ range, page }, state, event) => applySliderEvent(range, state, event, page),
    reconcile: (_setup, previous, proposed) => ok(controlled ? previous : proposed),
    synchronize: ({ range }, state, { value: next }) => {
      const taken = synchronizeSliderState(range, state, next)
      return taken.ok ? createMachineUpdate(taken.value) : taken
    },
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  return ok(Object.freeze({ ...controller, get range() { return setup().range } }))
}
