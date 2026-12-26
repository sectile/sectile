/** Controls with one value: whether a dialog is open, or whether a checkbox is checked. */
import type { Result } from '@sectile/core'
import { ControllerView } from '@sectile/core/adapter-runtime'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import { unsupportedKey } from '../choice/terminal-choice.js'
import type { TerminalKeyboardInput } from '../keyboard.js'

export interface TerminalValueConnection<State, Event, Value> {
  getSnapshot(): RevisionSnapshot<State>
  /** Takes the value that the owner holds. A control that keeps its own value refuses it. */
  syncControlledValue(value: Value): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

/** The part that Core's controllers of these controls have in common. */
export interface TerminalValueController<State, Event, Value> {
  getSnapshot(): RevisionSnapshot<State>
  follow(listener: () => void): () => void
  syncControlledValue(value: Value): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): RevisionResult<State, unknown>
  handleKeyboardInput(input: TerminalKeyboardInput): RevisionResult<State, unknown>
}

export interface TerminalUpdateOptions {
  /** Runs once after each new state, when everything else has heard of it. */
  readonly onUpdate?: () => void
}

/** What the keys mean to a control. */
interface ControlKeys<Event> {
  readonly toEvent: (input: TerminalKeyboardInput) => Event | null
  readonly unsupported: typeof unsupportedKey
}

/** Escape closes. One that finds nothing open is left to what is around the control. */
export const popupKeys: ControlKeys<'close'> = {
  toEvent: ({ key }) => (key === 'escape' ? 'close' : null),
  unsupported: unsupportedKey,
}

/** Enter and Space switch the value. */
export const toggleKeys: ControlKeys<'toggle'> = {
  toEvent: ({ key }) => (key === 'enter' || key === 'space' ? 'toggle' : null),
  unsupported: unsupportedKey,
}

/** Hands keys and events to a controller, and tells the application once of each new state. */
export function connectValueControl<State, Event, Value>(
  created: Result<TerminalValueController<State, Event, Value>>,
  { onUpdate }: TerminalUpdateOptions,
): Result<TerminalValueConnection<State, Event, Value>> {
  if (!created.ok) return created
  const controller = created.value, view = new ControllerView(controller, undefined, onUpdate)
  return { ok: true, value: Object.freeze({
    getSnapshot: controller.getSnapshot,
    syncControlledValue: (value: Value) => view.run(() => controller.syncControlledValue(value)),
    handleEvent: (event: Event) => view.run(() => controller.handleEvent(event).ok),
    handleKeyboardInput: (input: TerminalKeyboardInput) => view.run(() => controller.handleKeyboardInput(input).ok),
  }) }
}
