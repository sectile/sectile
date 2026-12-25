import type { Result } from '@sectile/core'
import {
  ControllerView,
  createControlledComponentController,
  type ControlledComponentController,
} from '@sectile/core/adapter-runtime'
import type { InteractionStateInput } from '@sectile/core/interaction'
import type { MachineUpdate, RevisionSnapshot } from '@sectile/core/revision'
import type { TerminalKeyboardInput } from '../keyboard.js'

export interface TerminalPopupConnection<State, Event> {
  getSnapshot(): RevisionSnapshot<State>
  syncControlledValue(open: boolean): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export interface Options<State, Event, Command extends object> {
  readonly controlled: boolean
  readonly initial: Result<State>
  readonly reducer: (state: State, event: Event) => Result<MachineUpdate<State, Command>>
  readonly create: (open: boolean, state: State) => Result<State>
  readonly read: (state: State) => boolean
  readonly close: Event
  readonly onOpenChange?: ((open: boolean) => void) | undefined
  readonly command?: ((command: Command) => void) | undefined
  readonly onUpdate?: (() => void) | undefined
  readonly interaction?: InteractionStateInput
}

export function createTerminalPopup<State, Event, Command extends object>(
  options: Options<State, Event, Command>,
): Result<TerminalPopupConnection<State, Event>> {
  const { controlled, initial, reducer, create, read, close, onOpenChange, command, onUpdate, interaction } = options
  const created = createControlledComponentController<State, Event, Command, boolean>({
    controlled, initial, reducer, create, read,
    ...(command === undefined ? {} : { publishEffect: command }),
    onChange: (open) => { onOpenChange?.(open) },
    ...(interaction === undefined ? {} : { interaction }),
  })
  return created.ok ? { ok: true, value: new TerminalPopup(created.value, close, onUpdate) } : created
}

class TerminalPopup<State, Event, Command extends object> implements TerminalPopupConnection<State, Event> {
  readonly #controller: ControlledComponentController<State, Event, Command, boolean>
  readonly #close: Event
  readonly #view: ControllerView

  public constructor(
    controller: ControlledComponentController<State, Event, Command, boolean>,
    close: Event,
    onUpdate: (() => void) | undefined,
  ) {
    this.#controller = controller
    this.#close = close
    this.#view = new ControllerView(controller, undefined, onUpdate)
  }

  public getSnapshot(): RevisionSnapshot<State> { return this.#controller.getSnapshot() }

  public syncControlledValue(open: boolean): Result<RevisionSnapshot<State>> {
    return this.#view.run(() => this.#controller.syncControlledValue(open))
  }

  public handleEvent(event: Event): boolean { return this.#view.run(() => this.#controller.handle(event).ok) }

  public handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    return input.key === 'escape' && this.handleEvent(this.#close)
  }
}
