import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createQuantityFieldController,
  getQuantityFieldDisplayUnits,
  type QuantityFieldCommand,
  type QuantityFieldConfiguration,
  type QuantityFieldControlledValues,
  type QuantityFieldController,
  type QuantityFieldControllerOptions,
  type QuantityFieldEvent,
  type QuantityFieldPolicies,
  type QuantityFieldState,
  type QuantityValue,
} from '@sectile/core/quantity-field'
import { unwrap } from '@sectile/core/result'
import { unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalConfiguration } from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'
import { TerminalNumberInput, toNumberInputEvent, type TerminalNumberConnection } from './text/number-input.js'

export type {
  QuantityFieldConfiguration,
  QuantityFieldControlledValues,
  QuantityFieldValueChangeDetails,
} from '@sectile/core/quantity-field'

export interface QuantityFieldOptions extends QuantityFieldControllerOptions {
  readonly onUpdate?: () => void
}

export type QuantityFieldQuantityChangeHandler = NonNullable<QuantityFieldOptions['onQuantityChange']>
export type QuantityFieldDisplayUnitChangeHandler = NonNullable<QuantityFieldOptions['onDisplayUnitChange']>
export type QuantityFieldInputStateChangeHandler = NonNullable<QuantityFieldOptions['onInputStateChange']>
export type QuantityFieldUpdateHandler = NonNullable<QuantityFieldOptions['onUpdate']>

/** The keys [ and ] show the amount in the unit before and in the one after. */
export interface QuantityFieldConnection extends TerminalNumberConnection<
  QuantityFieldEvent, QuantityFieldState, QuantityFieldConfiguration, QuantityFieldControlledValues
> {
  getQuantity(): QuantityValue | null
  getDisplayUnit(): string
}

export function createQuantityField(options: QuantityFieldOptions): FacadeConnection<QuantityFieldConnection> {
  return unwrap(tryCreateQuantityField(options))
}

export function tryCreateQuantityField(options: QuantityFieldOptions): Result<FacadeConnection<QuantityFieldConnection>> {
  return createFacadeConnection(options, (connected: QuantityFieldOptions): Result<QuantityFieldConnection> => {
    const terminal: TerminalConfiguration<QuantityFieldConfiguration> = { current: connected }
    const toEvent = (input: TerminalKeyboardInput, state: QuantityFieldState): QuantityFieldEvent | null =>
      toUnitEvent(input, state.displayUnit, terminal.current.policies) ?? toNumberInputEvent(input, state)
    const controller = createQuantityFieldController<TerminalKeyboardInput, QuantityFieldCommand>(connected, {
      toEvent, toEffect: (command) => command, unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalQuantityField({ ...connected, controller: controller.value }, toEvent, terminal) }
      : controller
  })
}

function toUnitEvent({ key, altKey, ctrlKey }: TerminalKeyboardInput, displayUnit: string, policies: QuantityFieldPolicies): QuantityFieldEvent | null {
  if (altKey === true || ctrlKey === true || key !== '[' && key !== ']') return null
  const units = getQuantityFieldDisplayUnits(policies, displayUnit)
  const unit = units[(units.indexOf(displayUnit) + (key === '[' ? -1 : 1) + units.length) % units.length]
  return unit === undefined || unit === displayUnit ? null : { type: 'set-display-unit', unit }
}

class TerminalQuantityField
  extends TerminalNumberInput<
    QuantityFieldEvent, QuantityFieldState, QuantityFieldCommand, QuantityFieldConfiguration, QuantityFieldControlledValues,
    QuantityFieldController<TerminalKeyboardInput, QuantityFieldCommand>
  >
  implements QuantityFieldConnection {
  public getQuantity(): QuantityValue | null { return this.getSnapshot().state.quantity }
  public getDisplayUnit(): string { return this.getSnapshot().state.displayUnit }
}
