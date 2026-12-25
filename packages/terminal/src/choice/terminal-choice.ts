/** Items that a person moves over, as options, radios, tabs, toggles, checkboxes, sections and tools are. */
import type { Result, SectileError, StableID } from '@sectile/core'
import { ControllerView } from '@sectile/core/adapter-runtime'
import type { ListboxState as ChoiceState } from '@sectile/core/listbox'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import type { TerminalKeyboardInput } from '../keyboard.js'

/** Refuses a key that means nothing to the control `name`. */
export function unsupportedKey(input: TerminalKeyboardInput, name: string): SectileError {
  return {
    class: 'transition-rejection',
    code: 'unsupported-terminal-key',
    message: `Terminal keyboard input does not map to a ${name} semantic event.`,
    details: { key: input.key },
  }
}

const CONTROL = /\p{Cc}/u

/** The text that a key types, or null for a key that types none. A key named by its own letter needs no `text`. */
export function printableText(input: TerminalKeyboardInput): string | null {
  const { key, text = key === 'space' ? ' ' : key.length === 1 ? key : '' } = input
  // A terminal sends Enter, Escape and Backspace as control characters, which an application may pass on as text.
  return input.altKey === true || input.ctrlKey === true || text === '' || CONTROL.test(text) ? null : text
}

/** The part that Core's controllers of these controls have in common. */
export interface TerminalChoiceController<ID extends StableID, Event, Values, Effect, State = ChoiceState<ID>> {
  getSnapshot(): RevisionSnapshot<State>
  follow(listener: () => void): () => void
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>>
  handleKeyboardInput(input: TerminalKeyboardInput): RevisionResult<State, Effect>
  handleEvent(event: Event): RevisionResult<State, Effect>
}

/** Hands keys and events to a controller, and tells the application once of each new state. */
export class TerminalChoice<ID extends StableID, Event, Values, Effect, State = ChoiceState<ID>> {
  readonly #controller: TerminalChoiceController<ID, Event, Values, Effect, State>
  readonly #view: ControllerView

  public constructor(controller: TerminalChoiceController<ID, Event, Values, Effect, State>, onUpdate: (() => void) | undefined) {
    this.#controller = controller
    this.#view = new ControllerView(controller, undefined, onUpdate)
  }

  public getSnapshot(): RevisionSnapshot<State> { return this.#controller.getSnapshot() }

  public syncControlledValues(values: Values): Result<RevisionSnapshot<State>> {
    return this.#view.run(() => this.#controller.syncControlledValues(values))
  }

  public handleEvent(event: Event): boolean {
    return this.#view.run(() => this.#controller.handleEvent(event).ok)
  }

  public handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    return this.#view.run(() => this.#controller.handleKeyboardInput(input).ok)
  }
}
