/** Items that a person moves over, as options, radios, tabs, toggles, checkboxes, sections and tools are. */
import type { Result, SectileError, StableID } from '@sectile/core'
import type { ListboxState as ChoiceState } from '@sectile/core/listbox'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import type { TerminalKeyboardInput } from '../keyboard.js'
import { createPublication } from './publication.js'

/** Refuses a key that means nothing to the control `name`. */
export function unsupportedKey(input: TerminalKeyboardInput, name: string): SectileError {
  return {
    class: 'transition-rejection',
    code: 'unsupported-terminal-key',
    message: `Terminal keyboard input does not map to a ${name} semantic event.`,
    details: { key: input.key },
  }
}

/** The text that a key types, or null for a key that types none. */
export function printableText(input: TerminalKeyboardInput): string | null {
  return input.altKey === true || input.ctrlKey === true || input.text === undefined || input.text.length === 0
    ? null
    : input.text
}

/** The part that Core's controllers of these controls have in common. */
export interface TerminalChoiceController<ID extends StableID, Event, Values, Effect, State = ChoiceState<ID>> {
  getSnapshot(): RevisionSnapshot<State>
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>>
  handleKeyboardInput(input: TerminalKeyboardInput): RevisionResult<State, Effect>
  handleEvent(event: Event): RevisionResult<State, Effect>
}

/** Hands keys and events to a controller, and tells the application once of each new state. */
export class TerminalChoice<ID extends StableID, Event, Values, Effect, State = ChoiceState<ID>> {
  /** Runs for an accepted event, also when a callback of the application failed. */
  public readonly publish: () => void
  readonly #controller: TerminalChoiceController<ID, Event, Values, Effect, State>

  public constructor(controller: TerminalChoiceController<ID, Event, Values, Effect, State>, onUpdate: (() => void) | undefined) {
    this.#controller = controller
    this.publish = createPublication(() => controller.getSnapshot().revision, onUpdate)
  }

  public getSnapshot(): RevisionSnapshot<State> { return this.#controller.getSnapshot() }

  public syncControlledValues(values: Values): Result<RevisionSnapshot<State>> {
    const result = this.#controller.syncControlledValues(values)
    if (result.ok) this.publish()
    return result
  }

  public handleEvent(event: Event): boolean { return this.#controller.handleEvent(event).ok }

  public handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    return this.#controller.handleKeyboardInput(input).ok
  }
}
