import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createPinInputController,
  type PinInputCommand,
  type PinInputConfiguration,
  type PinInputControlledValues,
  type PinInputControllerOptions,
  type PinInputEvent,
  type PinInputState,
} from '@sectile/core/pin-input'
import { unwrap } from '@sectile/core/result'
import { unsupportedKey } from './choice/terminal-choice.js'
import { TerminalConfiguredControl, type TerminalConfiguredConnection } from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { PinInputConfiguration, PinInputControlledValues } from '@sectile/core/pin-input'

export interface PinInputOptions extends PinInputControllerOptions {
  readonly onUpdate?: () => void
}

export type PinInputValueChangeHandler = NonNullable<PinInputOptions['onValueChange']>
export type PinInputCompleteHandler = NonNullable<PinInputOptions['onComplete']>
export type PinInputUpdateHandler = NonNullable<PinInputOptions['onUpdate']>

export interface PinInputConnection extends TerminalConfiguredConnection<
  PinInputEvent, PinInputState, PinInputConfiguration, PinInputControlledValues
> {}

export function createPinInput(options: PinInputOptions): FacadeConnection<PinInputConnection> {
  return unwrap(tryCreatePinInput(options))
}

export function tryCreatePinInput(options: PinInputOptions): Result<FacadeConnection<PinInputConnection>> {
  return createFacadeConnection(options, (connected: PinInputOptions): Result<PinInputConnection> => {
    const controller = createPinInputController<TerminalKeyboardInput, PinInputCommand>(connected, {
      toEvent: toPinInputEvent, toEffect: (command) => command, unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalConfiguredControl({ ...connected, controller: controller.value }, toPinInputEvent) }
      : controller
  })
}

/** The text of an input can be a typed character or a pasted code. */
function toPinInputEvent({ key, text, altKey, ctrlKey }: TerminalKeyboardInput): PinInputEvent | null {
  if (altKey === true || ctrlKey === true) return null
  if (key === 'left') return 'previous'
  if (key === 'right') return 'next'
  if (key === 'backspace' || key === 'delete') return key
  return text ? { type: 'input', value: text } : null
}
