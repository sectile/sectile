import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createNumberFieldController,
  type NumberFieldCommand,
  type NumberFieldConfiguration,
  type NumberFieldControlledValues,
  type NumberFieldController,
  type NumberFieldControllerOptions,
  type NumberFieldEvent,
  type NumberFieldState,
} from '@sectile/core/number-field'
import { unwrap } from '@sectile/core/result'
import { unsupportedKey } from './choice/terminal-choice.js'
import type { TerminalKeyboardInput } from './keyboard.js'
import { TerminalNumberInput, toNumberInputEvent, type TerminalNumberConnection } from './text/number-input.js'

export type { NumberFieldConfiguration, NumberFieldControlledValues, NumberFieldValueChangeDetails } from '@sectile/core/number-field'

export interface NumberFieldOptions extends NumberFieldControllerOptions {
  readonly onUpdate?: () => void
}

export type NumberFieldValueChangeHandler = NonNullable<NumberFieldOptions['onValueChange']>
export type NumberFieldInputStateChangeHandler = NonNullable<NumberFieldOptions['onInputStateChange']>
export type NumberFieldUpdateHandler = NonNullable<NumberFieldOptions['onUpdate']>

export interface NumberFieldConnection extends TerminalNumberConnection<
  NumberFieldEvent, NumberFieldState, NumberFieldConfiguration, NumberFieldControlledValues
> {
  getValue(): string | null
}

export function createNumberField(options: NumberFieldOptions = {}): FacadeConnection<NumberFieldConnection> {
  return unwrap(tryCreateNumberField(options))
}

export function tryCreateNumberField(options: NumberFieldOptions = {}): Result<FacadeConnection<NumberFieldConnection>> {
  return createFacadeConnection(options, (connected: NumberFieldOptions): Result<NumberFieldConnection> => {
    const controller = createNumberFieldController<TerminalKeyboardInput, NumberFieldCommand>(connected, {
      toEvent: toNumberInputEvent, toEffect: (command) => command, unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalNumberField({ ...connected, controller: controller.value }, toNumberInputEvent) }
      : controller
  })
}

class TerminalNumberField
  extends TerminalNumberInput<
    NumberFieldEvent, NumberFieldState, NumberFieldCommand, NumberFieldConfiguration, NumberFieldControlledValues,
    NumberFieldController<TerminalKeyboardInput, NumberFieldCommand>
  >
  implements NumberFieldConnection {
  public getValue(): string | null { return this.getSnapshot().state.value }
}
