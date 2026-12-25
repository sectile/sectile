/** Controls whose rows, cells or items the application replaces while a person is in them, as grids, trees and feeds. */
import type { Result } from '@sectile/core'
import { ControllerView } from '@sectile/core/adapter-runtime'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import type { TerminalKeyboardInput } from '../keyboard.js'

export interface TerminalTransitionDetails<Event, State, Effect> {
  readonly event: Event
  readonly result: RevisionResult<State, Effect>
}

export interface TerminalControlOptions<Event, State, Effect, Controller> {
  readonly controller: Controller
  /** Tells of each event that a person or the application sent, also of one that was refused. */
  readonly onTransition?: (details: TerminalTransitionDetails<Event, State, Effect>) => void
  readonly onUpdate?: () => void
}

/** The part that Core's controllers of these controls have in common. */
export interface TerminalController<Event, State, Effect> {
  getSnapshot(): RevisionSnapshot<State>
  follow(listener: () => void): () => void
  handleEvent(event: Event): RevisionResult<State, Effect>
  /** Takes a key that types a part of a name, for a control that finds its rows by their names. */
  search?(input: TerminalKeyboardInput): Result<Event> | null
}

/** Hands keys and events to a controller, and tells the application once of each new state. */
export class TerminalControl<Event, State, Effect, Controller extends TerminalController<Event, State, Effect>> {
  protected readonly controller: Controller
  readonly #toEvent: (input: TerminalKeyboardInput, state: State) => Event | null
  readonly #onTransition: TerminalControlOptions<Event, State, Effect, Controller>['onTransition']
  readonly #view: ControllerView

  /** `show` runs for each new state before the application hears of it. */
  public constructor(
    { controller, onTransition, onUpdate }: TerminalControlOptions<Event, State, Effect, Controller>,
    toEvent: (input: TerminalKeyboardInput, state: State) => Event | null,
    show?: () => void,
  ) {
    this.controller = controller
    this.#toEvent = toEvent
    this.#onTransition = onTransition
    this.#view = new ControllerView(controller, show, onUpdate)
  }

  public getSnapshot(): RevisionSnapshot<State> { return this.controller.getSnapshot() }

  public handleEvent(event: Event): boolean {
    return this.change(() => {
      const result = this.controller.handleEvent(event)
      this.#onTransition?.(Object.freeze({ event, result }))
      return result.ok
    })
  }

  public handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    const found = this.controller.search?.(input) ?? null
    if (found !== null) return found.ok && this.handleEvent(found.value)
    const event = this.#toEvent(input, this.getSnapshot().state)
    return event !== null && this.handleEvent(event)
  }

  /** The new state is in place also when a callback of the application failed, so the application hears of it anyway. */
  protected change<Value>(step: () => Value): Value { return this.#view.run(step) }
}

/** The part that Core's controllers have in common when their owner may put other items and rules in place. */
export interface TerminalConfiguredController<Event, State, Effect, Configuration, Values>
  extends TerminalController<Event, State, Effect> {
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>>
  configure(configuration: Configuration, values?: Values): Result<RevisionSnapshot<State>>
}

/** What a terminal does with a grid, a tree or a tree grid. */
export interface TerminalConfiguredConnection<Event, State, Configuration, Values> {
  getSnapshot(): RevisionSnapshot<State>
  /** Takes the values that the owner holds. Each value is given exactly when the control was created with it. */
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>>
  /** Puts other items and rules in the place of the old ones, together with the values that belong to them. */
  configure(configuration: Configuration, values?: Values): Result<RevisionSnapshot<State>>
  handleEvent(event: Event): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

/** What is in place now, together with what only a terminal needs to know, such as which arrows it reads. */
export interface TerminalConfiguration<Configuration> { current: Configuration }

export class TerminalConfiguredControl<
  Event, State, Effect, Configuration, Values,
  Controller extends TerminalConfiguredController<Event, State, Effect, Configuration, Values>,
> extends TerminalControl<Event, State, Effect, Controller>
  implements TerminalConfiguredConnection<Event, State, Configuration, Values> {
  readonly #terminal: TerminalConfiguration<Configuration> | undefined

  public constructor(
    options: TerminalControlOptions<Event, State, Effect, Controller>,
    toEvent: (input: TerminalKeyboardInput, state: State) => Event | null,
    terminal?: TerminalConfiguration<Configuration>,
    show?: () => void,
  ) {
    super(options, toEvent, show)
    this.#terminal = terminal
  }

  public syncControlledValues(values: Values): Result<RevisionSnapshot<State>> {
    return this.change(() => this.controller.syncControlledValues(values))
  }

  public configure(configuration: Configuration, values?: Values): Result<RevisionSnapshot<State>> {
    const terminal = this.#terminal, previous = terminal?.current
    if (terminal !== undefined) terminal.current = configuration
    const result = this.change(() => this.controller.configure(configuration, values))
    if (!result.ok && terminal !== undefined) terminal.current = previous as Configuration
    return result
  }
}
