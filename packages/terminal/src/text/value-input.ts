/** Fields whose text stands for a value, as that of a number, a quantity, a date or a time does. */
import type { CoreErrorCode } from '@sectile/core'
import type { RevisionResult } from '@sectile/core/revision'
import type { TextEditingState, TextEvent } from '@sectile/core/text'
import {
  TerminalConfiguredControl,
  type TerminalConfiguredConnection,
  type TerminalConfiguredController,
} from '../composite/terminal-control.js'
import type { TerminalKeyboardInput } from '../keyboard.js'
import { toTextEvent } from './text.input.js'

interface ValueInputState { readonly inputState: TextEditingState }

/** What a key does in any of these fields. */
export type ValueInputEvent = 'commit' | 'cancel' | { readonly type: 'text'; readonly event: TextEvent }

export interface TerminalValueConnection<Event, State, Configuration, Values, Code extends string = CoreErrorCode>
  extends TerminalConfiguredConnection<Event, State, Configuration, Values, Code> {
  /** The text to show, which is the typed one until it is committed or given up. */
  getText(): string
  /** Where the caret is in the text. */
  getCaret(): number
  /** Types a text at the caret, as a paste does. */
  handleTextInput(text: string): boolean
}

export function toValueInputEvent(input: TerminalKeyboardInput, { inputState }: ValueInputState): ValueInputEvent | null {
  if (input.altKey === true || input.ctrlKey === true) return null
  if (input.key === 'enter') return 'commit'
  if (input.key === 'escape') return 'cancel'
  const event = toTextEvent(input, inputState)
  return event === null ? null : { type: 'text', event }
}

/** The part that the controllers of these fields have in common. */
export interface TerminalTypedController<Event, State, Effect, Configuration, Values, Code extends string = CoreErrorCode>
  extends TerminalConfiguredController<Event, State, Effect, Configuration, Values, Code> {
  handleKeyboardInput(input: TerminalKeyboardInput): RevisionResult<State, Effect, Code>
}

/** One text or several that a person types into. */
export class TerminalTypedControl<
  Event, State, Effect, Configuration, Values,
  Controller extends TerminalTypedController<Event, State, Effect, Configuration, Values, Code>, Code extends string = CoreErrorCode,
> extends TerminalConfiguredControl<Event, State, Effect, Configuration, Values, Controller, Code> {
  /** The controller knows whether there is a text to give up. Without one the key is for what is around the field. */
  public override handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    return this.change(() => this.controller.handleKeyboardInput(input).ok)
  }

  public handleTextInput(text: string): boolean {
    if (typeof text !== 'string') return false
    // A pasted text is never the name of a key.
    const event = this.toEvent({ key: '', text })
    return event !== null && this.handleEvent(event)
  }
}

export class TerminalValueInput<
  Event, State extends ValueInputState, Effect, Configuration, Values,
  Controller extends TerminalTypedController<Event, State, Effect, Configuration, Values, Code>, Code extends string = CoreErrorCode,
> extends TerminalTypedControl<Event, State, Effect, Configuration, Values, Controller, Code>
  implements TerminalValueConnection<Event, State, Configuration, Values, Code> {
  public getText(): string { return this.getSnapshot().state.inputState.snapshot.text }
  public getCaret(): number { return this.getSnapshot().state.inputState.snapshot.selection.focusCodeUnitOffset }
}
