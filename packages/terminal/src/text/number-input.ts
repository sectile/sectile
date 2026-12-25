/** Fields that hold one number, alone or as the amount of a unit. */
import type { NumberFieldEvent } from '@sectile/core/number-field'
import type { RevisionResult } from '@sectile/core/revision'
import type { TextEditingState } from '@sectile/core/text'
import {
  TerminalConfiguredControl,
  type TerminalConfiguredConnection,
  type TerminalConfiguredController,
} from '../composite/terminal-control.js'
import type { TerminalKeyboardInput } from '../keyboard.js'
import { toCaretEvent, toTerminalTextInput, toTextEvent } from './text.input.js'

interface NumberInputState { readonly inputState: TextEditingState }

export interface TerminalNumberConnection<Event, State, Configuration, Values>
  extends TerminalConfiguredConnection<Event, State, Configuration, Values> {
  /** The text to show, which is the typed one until it is committed or given up. */
  getText(): string
  /** Where the caret is in the text. */
  getCaret(): number
  /** Types a text at the caret, as a paste does. */
  handleTextInput(text: string): boolean
}

export function toNumberInputEvent(input: TerminalKeyboardInput, { inputState }: NumberInputState): NumberFieldEvent | null {
  if (input.altKey === true || input.ctrlKey === true) return null
  if (input.key === 'enter') return 'commit'
  if (input.key === 'escape') return 'cancel'
  const event = toCaretEvent(inputState, input)
  if (event !== null) return { type: 'text', event }
  const typed = toTerminalTextInput(inputState, input), edit = typed === null ? null : toTextEvent(typed)
  return edit === null ? null : { type: 'text', event: edit }
}

export class TerminalNumberInput<
  Event, State extends NumberInputState, Effect, Configuration, Values,
  Controller extends TerminalConfiguredController<Event | NumberFieldEvent, State, Effect, Configuration, Values> & {
    handleKeyboardInput(input: TerminalKeyboardInput): RevisionResult<State, Effect>
  },
> extends TerminalConfiguredControl<Event | NumberFieldEvent, State, Effect, Configuration, Values, Controller>
  implements TerminalNumberConnection<Event | NumberFieldEvent, State, Configuration, Values> {
  public getText(): string { return this.getSnapshot().state.inputState.snapshot.text }
  public getCaret(): number { return this.getSnapshot().state.inputState.snapshot.selection.focusCodeUnitOffset }

  /** Core knows whether there is a text to give up. Without one the key is for what is around the field. */
  public override handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    return this.change(() => this.controller.handleKeyboardInput(input).ok)
  }

  public handleTextInput(text: string): boolean {
    if (typeof text !== 'string') return false
    // A pasted text is never the name of a key.
    const event = toNumberInputEvent({ key: '', text }, this.getSnapshot().state)
    return event !== null && this.handleEvent(event)
  }
}
