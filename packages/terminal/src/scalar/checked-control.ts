import type { Result } from '@sectile/core'
import {
  ControllerView,
  createControlledComponentController,
  type ControlledComponentController,
} from '@sectile/core/adapter-runtime'
import type { InteractionStateInput } from '@sectile/core/interaction'
import type { MachineUpdate, RevisionSnapshot } from '@sectile/core/revision'
import type { TerminalKeyboardInput } from '../keyboard.js'

export interface TerminalCheckedControl<State, Event, Value> {
  getSnapshot(): RevisionSnapshot<State>
  syncControlledValue(value: Value): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export interface Options<State, Event, Command extends object, Value> {
  readonly controlled: boolean
  readonly initial: Result<State>
  readonly toggleEvent: Event
  readonly reducer: (state: State, event: Event) => Result<MachineUpdate<State, Command>>
  readonly create: (value: Value) => Result<State>
  readonly read: (state: State) => Value
  readonly onChange: ((value: Value) => void) | undefined
  readonly onUpdate: (() => void) | undefined
  readonly interaction?: InteractionStateInput
}

export function createTerminalCheckedControl<State, Event, Command extends object, Value>(
  options: Options<State, Event, Command, Value>,
): Result<TerminalCheckedControl<State, Event, Value>> {
  const { controlled, initial, reducer, create, read, onChange, onUpdate, interaction, toggleEvent } = options
  const created = createControlledComponentController<State, Event, Command, Value>({
    controlled, initial, reducer, create, read,
    onChange: (value) => { onChange?.(value) },
    ...(interaction === undefined ? {} : { interaction }),
  })
  return created.ok ? { ok: true, value: new CheckedControl(created.value, toggleEvent, onUpdate) } : created
}

class CheckedControl<State, Event, Command extends object, Value> implements TerminalCheckedControl<State, Event, Value> {
  readonly #controller: ControlledComponentController<State, Event, Command, Value>
  readonly #toggleEvent: Event
  readonly #view: ControllerView

  public constructor(
    controller: ControlledComponentController<State, Event, Command, Value>,
    toggleEvent: Event,
    onUpdate: (() => void) | undefined,
  ) {
    this.#controller = controller
    this.#toggleEvent = toggleEvent
    this.#view = new ControllerView(controller, undefined, onUpdate)
  }

  public getSnapshot(): RevisionSnapshot<State> { return this.#controller.getSnapshot() }

  public syncControlledValue(value: Value): Result<RevisionSnapshot<State>> {
    return this.#view.run(() => this.#controller.syncControlledValue(value))
  }

  public handleEvent(event: Event): boolean { return this.#view.run(() => this.#controller.handle(event).ok) }

  public handleKeyboardInput({ key }: TerminalKeyboardInput): boolean {
    return (key === 'enter' || key === 'space') && this.handleEvent(this.#toggleEvent)
  }
}
