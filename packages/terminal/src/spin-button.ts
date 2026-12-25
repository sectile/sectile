import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createSpinButtonController,
  type SpinButtonConfiguration,
  type SpinButtonControlledValues,
  type SpinButtonController,
  type SpinButtonControllerOptions,
  type SpinButtonEvent,
  type SpinButtonState,
} from '@sectile/core/spin-button'
import { unsupportedKey } from './choice/terminal-choice.js'
import { applyTerminalTextInput, type TerminalKeyboardInput } from './keyboard.js'
import { TerminalRangeControl, toRangeStep, type TerminalRangeConnection } from './scalar/range-control.js'

export type { SpinButtonConfiguration, SpinButtonControlledValues } from '@sectile/core/spin-button'

export interface SpinButtonOptions extends SpinButtonControllerOptions {
  readonly onUpdate?: () => void
}

export type SpinButtonValueChangeHandler = NonNullable<SpinButtonOptions['onValueChange']>
export type SpinButtonDraftChangeHandler = NonNullable<SpinButtonOptions['onDraftChange']>
export type SpinButtonUpdateHandler = NonNullable<SpinButtonOptions['onUpdate']>

export interface SpinButtonConnection extends TerminalRangeConnection<
  SpinButtonEvent, SpinButtonState, SpinButtonConfiguration, SpinButtonControlledValues
> {
  /** The text to show, which is the typed one until it is committed or given up. */
  getText(): string
}

export function createSpinButton(options: SpinButtonOptions): FacadeConnection<SpinButtonConnection> {
  return unwrap(tryCreateSpinButton(options))
}

export function tryCreateSpinButton(options: SpinButtonOptions): Result<FacadeConnection<SpinButtonConnection>> {
  return createFacadeConnection(options, (connected: SpinButtonOptions): Result<SpinButtonConnection> => {
    const controller = createSpinButtonController<TerminalKeyboardInput>(connected, {
      toEvent: toSpinButtonEvent, toEffect: (command) => command, unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalSpinButton({ ...connected, controller: controller.value }, toSpinButtonEvent) }
      : controller
  })
}

function toSpinButtonEvent(input: TerminalKeyboardInput, { draft, value }: SpinButtonState): SpinButtonEvent | null {
  const { key, altKey, ctrlKey } = input
  if (altKey === true || ctrlKey === true) return null
  if (key === 'enter') return 'commit'
  // Without a typed text the key is for what is around the control.
  if (key === 'escape') return draft === null ? null : 'cancel'
  const step = key === 'left' || key === 'right' ? null : toRangeStep(key)
  if (step !== null) return step
  const text = applyTerminalTextInput(draft ?? value, input)
  return text === null ? null : { type: 'input', text }
}

class TerminalSpinButton
  extends TerminalRangeControl<
    SpinButtonEvent, SpinButtonState, never, SpinButtonConfiguration, SpinButtonControlledValues,
    SpinButtonController<TerminalKeyboardInput>
  >
  implements SpinButtonConnection {
  public getText(): string {
    const { draft, value } = this.getSnapshot().state
    return draft ?? value
  }
}
