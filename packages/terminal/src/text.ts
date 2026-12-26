import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { InteractionStateInput } from '@sectile/core/interaction'
import { unwrap } from '@sectile/core/result'
import {
  createTextController as createCoreTextController,
  type TextController as CoreTextController,
  type TextControlledValues,
  type TextControllerOptions,
  type TextEditingState,
  type TextEvent,
} from '@sectile/core/text'
import { unsupportedKey } from './choice/terminal-choice.js'
import {
  TerminalConfiguredControl,
  type TerminalConfiguredConnection,
  type TerminalControlOptions,
  type TerminalTransitionDetails,
} from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'
import { toTextEvent } from './text/text.input.js'

export type { TextControlledValues, TextControllerOptions, TextEvent, TextValueChangeDetails } from '@sectile/core/text'
export { toTextEvent } from './text/text.input.js'

export type TextControllerValueChangeHandler = NonNullable<TextControllerOptions['onValueChange']>

/** The text of a field without a screen, for an application that shows it itself. */
export type TextController = CoreTextController<TerminalKeyboardInput>

export interface TextTransitionDetails extends TerminalTransitionDetails<TextEvent, TextEditingState, never> {}

export interface TextConnectionOptions extends TerminalControlOptions<TextEvent, TextEditingState, never, TextController> {}

export type TextConnectionTransitionHandler = NonNullable<TextConnectionOptions['onTransition']>
export type TextConnectionUpdateHandler = NonNullable<TextConnectionOptions['onUpdate']>

export interface TextConnection
  extends TerminalConfiguredConnection<TextEvent, TextEditingState, InteractionStateInput, TextControlledValues> {
  getValue(): string
  /** Where the caret is in the text. */
  getCaret(): number
  /** Types a text at the caret, as a paste does. */
  handleTextInput(text: string): boolean
}

export type TextOptions = TextControllerOptions & Omit<TextConnectionOptions, 'controller'>

export function createTextController(options: TextControllerOptions = {}): Result<TextController> {
  return createCoreTextController<TerminalKeyboardInput>(options, {
    toEvent: toTextEvent, toEffect: (command) => command, unsupported: unsupportedKey,
  })
}

export function createText(options: TextOptions = {}): FacadeConnection<TextConnection> {
  return unwrap(tryCreateText(options))
}

export function tryCreateText(options: TextOptions = {}): Result<FacadeConnection<TextConnection>> {
  return createFacadeConnection(options, (connected: TextOptions): Result<TextConnection> => {
    const controller = createTextController(connected)
    return controller.ok ? { ok: true, value: connectText({ ...connected, controller: controller.value }) } : controller
  })
}

/** Connects a text to the keys of a terminal. */
export function connectText(options: TextConnectionOptions): TextConnection {
  return new TerminalText(options, toTextEvent)
}

class TerminalText extends TerminalConfiguredControl<
  TextEvent, TextEditingState, never, InteractionStateInput, TextControlledValues, TextController
> implements TextConnection {
  public getValue(): string { return this.getSnapshot().state.snapshot.text }
  public getCaret(): number { return this.getSnapshot().state.snapshot.selection.focusCodeUnitOffset }

  public handleTextInput(text: string): boolean {
    // A pasted text is never the name of a key.
    return typeof text === 'string' && this.handleKeyboardInput({ key: '', text })
  }
}
