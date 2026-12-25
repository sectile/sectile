/** A control without a screen: its state, its keys and events, and the values that its owner may hold. */
import { controlledShapeError, createSemanticController } from './adapter-runtime.js'
import {
  requireInteraction,
  tryCreateInteractionState,
  type InteractionIntent,
  type InteractionState,
  type InteractionStateInput,
} from './interaction.js'
import { drain } from './internal/kernel/foundation.js'
import { rejectRevisionInput, type MachineUpdate, type RevisionResult, type RevisionSnapshot } from './revision.js'
import type { Result, SectileError } from './shared.js'
import type { TextSelectionInput } from './text.js'

/** What a host adds to a control: how it reads its keys and how it names what the machine asks for. */
export interface ControlHost<Input, Event, Command, Effect, State = unknown> {
  /** The event that a key names in this state, or null for a key that means nothing here. */
  readonly toEvent: (input: Input, state: State) => Event | null
  readonly toEffect: (command: Command) => Effect
  /** Refuses a key that means nothing here. `name` is the name of the control. */
  readonly unsupported: (input: Input, name: string) => SectileError
  /** Runs for each effect of an accepted change, before the application hears of the change. */
  readonly publishEffect?: ((effect: Effect) => void) | undefined
  /**
   * Runs once an accepted event has been published, also when a callback of the application failed. It runs for a
   * change of the owner too, when that change gives the host something to do.
   */
  readonly complete?: ((effects: readonly Effect[]) => void) | undefined
}

/** One value of a control that its owner may hold. */
export interface OwnedValue<State, Value> {
  readonly controlled: boolean
  readonly read: (state: State) => Value
  /** Whether two values are the same. Defaults to `Object.is`. */
  readonly same?: (left: Value, right: Value) => boolean
  readonly notify: (value: Value, previousValue: Value) => void
  /**
   * Whether the control may have to put another value in the place of the one that is given, as a cursor in a row that
   * the owner closes. The owner then hears of the other value.
   */
  readonly yields?: boolean
}

/** Every value that an owner can hold, in the order in which the application hears of a change. */
export type OwnedValues<State, Values extends object> = {
  readonly [Name in keyof Values]-?: OwnedValue<State, Exclude<Values[Name], undefined>>
}

export interface OwnedMachine<State, Event, Command, Input, Values extends object> {
  readonly name: string
  readonly initial: Result<State>
  readonly values: OwnedValues<State, Values>
  readonly apply: (state: State, event: Event) => Result<MachineUpdate<State, Command>>
  /** Keeps the parts that the owner holds and takes the others from the proposal. */
  readonly reconcile: (previous: State, proposed: State) => Result<State>
  readonly intent: (event: Event) => InteractionIntent
  /** What the control itself does for a command, before the host and the application hear of it. */
  readonly execute?: ((command: Command) => void) | undefined
  /** Tells the application of a command, once it has heard of the new values and before the host is done. */
  readonly report?: ((command: Command) => void) | undefined
  /** What the event of a key becomes in this state. Null leaves the key to whatever is around the control. */
  readonly refine?: ((event: Event, state: State) => Event | null) | undefined
  /** Reads a key that names no event, such as a letter that searches. Null means that it is no such key. */
  readonly search?: ((input: Input, state: State) => Result<Event> | null) | undefined
}

export interface OwnedConfiguration {
  readonly interaction: InteractionStateInput
  /** Puts the new items and rules in the place of the old ones, right after the new state. */
  readonly commit: () => void
}

export interface OwnedController<State, Event, Input, Effect> {
  getSnapshot(): RevisionSnapshot<State>
  handleKeyboardInput(input: Input, expectedRevision?: number): RevisionResult<State, Effect>
  handleEvent(event: Event, expectedRevision?: number): RevisionResult<State, Effect>
}

export interface OwnedRuntime<State, Event, Command, Input, Effect, Values extends object>
  extends OwnedController<State, Event, Input, Effect> {
  /** Whether a person may use the control, and whether they may change something in it. */
  getInteraction(): InteractionState
  /**
   * Takes the state that `values` lead to. Each value is given exactly when the owner holds it. A new configuration
   * comes with the values that belong to it, so items and values never have to arrive in a certain order. It may also
   * bring another value for one that the control keeps itself. Values that change nothing make no new revision.
   */
  take(
    values: Values,
    step: (state: State) => Result<MachineUpdate<State, Command>>,
    configuration?: OwnedConfiguration,
  ): Result<RevisionSnapshot<State>>
}

export function createOwnedController<State, Event, Command, Input, Effect, Values extends object>(
  machine: OwnedMachine<State, Event, Command, Input, Values>,
  input: InteractionStateInput,
  host: ControlHost<Input, Event, Command, Effect, State>,
): Result<OwnedRuntime<State, Event, Command, Input, Effect, Values>> {
  const created = tryCreateInteractionState(input)
  if (!created.ok) return created
  let interaction = created.value
  const names = Object.keys(machine.values) as (keyof Values & string)[]
  const owned = names.map((name) => ({ name, value: machine.values[name] as unknown as OwnedValue<State, unknown> }))
  const controlled = Object.fromEntries(owned.map(({ name, value }) => [name, value.controlled])) as
    Readonly<Record<keyof Values & string, boolean>>
  const same = (value: OwnedValue<State, unknown>, left: unknown, right: unknown): boolean =>
    Object.is(left, right) || value.same?.(left, right) === true
  const { execute, report } = machine
  const { complete } = host
  // The commands of the event that is being published. An event inside a callback first reports what came before it.
  const unreported: Command[] = []
  const built = createSemanticController<State, Event, Command, Effect>({
    initial: machine.initial,
    reducer: machine.apply,
    reconcile: machine.reconcile,
    notify: owned.map(({ value }) => (previous: State, proposed: State) => {
      const before = value.read(previous), after = value.read(proposed)
      if (!same(value, before, after)) value.notify(after, before)
    }),
    toEffect: host.toEffect,
    ...(report !== undefined
      ? { execute: (command: Command) => { unreported.push(command); execute?.(command) } }
      : execute === undefined ? {} : { execute }),
    ...(host.publishEffect === undefined ? {} : { publishEffect: host.publishEffect }),
    ...(report !== undefined
      ? { complete: (effects: readonly Effect[]) => {
          drain((attempt) => {
            for (const command of unreported.splice(0)) attempt(() => { report(command) })
            attempt(() => { complete?.(effects) })
          })
        } }
      : complete === undefined ? {} : { complete }),
    interaction,
    interactionIntent: machine.intent,
  })
  if (!built.ok) return built
  const runtime = built.value
  // Reading the values of an owner may run its code, which must not change the state that they are compared with.
  let taking = false
  const handleEvent = (event: Event, expectedRevision?: number): RevisionResult<State, Effect> => taking
    ? rejectRevisionInput(runtime.getSnapshot(), busy(machine.name))
    : runtime.handle(event, expectedRevision)
  return { ok: true, value: {
    getInteraction: () => interaction,
    getSnapshot: () => runtime.getSnapshot(),
    handleEvent,
    handleKeyboardInput: (key, expectedRevision) => {
      const snapshot = runtime.getSnapshot()
      const named = host.toEvent(key, snapshot.state)
      // A person can always get out of something, also of a control that was disabled meanwhile.
      const leaves = named !== null && machine.intent(named) === 'configure'
      const permitted = requireInteraction(interaction, leaves ? 'configure' : 'navigate')
      if (!permitted.ok) return rejectRevisionInput(snapshot, permitted.error)
      const event = named === null || machine.refine === undefined ? named : machine.refine(named, snapshot.state)
      if (event !== null) return handleEvent(event, expectedRevision)
      const found = named === null ? machine.search?.(key, snapshot.state) ?? null : null
      if (found === null) return rejectRevisionInput(snapshot, host.unsupported(key, machine.name))
      return found.ok ? handleEvent(found.value, expectedRevision) : rejectRevisionInput(snapshot, found.error)
    },
    take: (values, step, configuration) => {
      const given = values as Partial<Readonly<Record<keyof Values & string, unknown>>>
      const error = controlledShapeError(machine.name, controlled, configuration === undefined
        ? given
        : Object.fromEntries(names.map((name) => [name, controlled[name] ? given[name] : undefined])) as typeof given)
      if (error !== null) return { ok: false, error }
      const next = configuration === undefined ? created : tryCreateInteractionState(configuration.interaction)
      if (!next.ok) return next
      if (taking) return { ok: false, error: busy(machine.name) }
      const accepted = runtime.getSnapshot()
      taking = true
      let update: Result<MachineUpdate<State, Command>>
      try { update = step(accepted.state) }
      finally { taking = false }
      if (!update.ok) return update
      const { state, commands } = update.value
      const notices = owned.flatMap(({ name, value }) => {
        if (!value.controlled || value.yields !== true) return []
        const kept = value.read(state)
        return same(value, given[name], kept) ? [] : [() => { value.notify(kept, given[name]) }]
      })
      if (state === accepted.state && configuration === undefined && notices.length === 0) return { ok: true, value: accepted }
      const effects = Object.freeze(commands.map(host.toEffect))
      return runtime.replace({ ok: true, value: state }, {
        commit: () => {
          if (configuration === undefined) return
          interaction = next.value
          runtime.syncInteraction(next.value)
          configuration.commit()
        },
        notices: [
          ...commands.flatMap((command, index) => [
            () => { execute?.(command) },
            () => { host.publishEffect?.(effects[index] as Effect) },
          ]),
          ...notices,
          ...commands.map((command) => () => { report?.(command) }),
          ...(effects.length === 0 ? [] : [() => { complete?.(effects) }]),
        ],
      })
    },
  } }
}

function busy(name: string): SectileError<'controller-busy'> {
  return {
    class: 'transition-rejection',
    code: 'controller-busy',
    message: `The ${name} is taking the values of its owner.`,
  }
}

/** What an owner gives together with its values. */
export interface OwnerPresence {
  /** Whether the control holds the focus. The cursor then stays where the person put it. */
  readonly focused?: boolean
}

/** What the host of a control knows beside the values of the owner. */
export interface HostPresence extends OwnerPresence {
  /** Where the caret is in the text of the control, for a host that moves it without an event. */
  readonly selection?: TextSelectionInput
}

/** A control whose owner can put other items and rules in the place of the old ones. */
export interface ConfiguredMachine<Configuration, Setup, State, Event, Command, Values extends object>
  extends Pick<OwnedMachine<State, Event, Command, unknown, Values>, 'name' | 'values' | 'intent' | 'execute' | 'report' | 'refine'> {
  /** Checks a configuration and makes from it what the rules need. */
  readonly prepare: (configuration: Configuration) => Result<Setup>
  readonly create: (setup: Setup) => Result<State>
  readonly apply: (setup: Setup, state: State, event: Event) => Result<MachineUpdate<State, Command>>
  readonly reconcile: (setup: Setup, previous: State, proposed: State) => Result<State>
  /** Takes the values of the owner for these items, which may be other ones than the state was made for. */
  readonly synchronize: (setup: Setup, state: State, values: Values & HostPresence) => Result<MachineUpdate<State, Command>>
}

export interface ConfiguredController<Configuration, State, Event, Input, Effect, Values extends object>
  extends OwnedController<State, Event, Input, Effect> {
  /** Whether a person may use the control, and whether they may change something in it. */
  getInteraction(): InteractionState
  /** Takes the values that the owner holds. Each value is given exactly when the control was created with it. */
  syncControlledValues(values: Values & HostPresence): Result<RevisionSnapshot<State>>
  /**
   * Puts other items and rules in the place of the old ones, together with the values that belong to them. What a
   * configuration leaves out takes its default. A person keeps the place, and an edit goes on, as far as the new items
   * allow it. A value that the control keeps itself stays too, unless another one is given with the items, such as one
   * that had to wait for its item.
   */
  configure(configuration: Configuration, values?: Values & HostPresence): Result<RevisionSnapshot<State>>
}

export interface ConfiguredRuntime<Configuration, Setup, State, Event, Input, Effect, Values extends object> {
  readonly controller: ConfiguredController<Configuration, State, Event, Input, Effect, Values>
  /** The items and rules that are in place now. */
  setup(): Setup
}

export function createConfiguredController<
  Configuration extends InteractionStateInput, Setup, State, Event, Command, Input, Effect, Values extends object,
>(
  machine: ConfiguredMachine<Configuration, Setup, State, Event, Command, Values>,
  configuration: Configuration,
  host: ControlHost<Input, Event, Command, Effect, State>,
): Result<ConfiguredRuntime<Configuration, Setup, State, Event, Input, Effect, Values>> {
  const first = machine.prepare(configuration)
  if (!first.ok) return first
  let setup = first.value
  const created = createOwnedController<State, Event, Command, Input, Effect, Values>({
    name: machine.name,
    initial: machine.create(setup),
    values: machine.values,
    apply: (state, event) => machine.apply(setup, state, event),
    reconcile: (previous, proposed) => machine.reconcile(setup, previous, proposed),
    intent: machine.intent,
    execute: machine.execute,
    report: machine.report,
    refine: machine.refine,
  }, configuration, host)
  if (!created.ok) return created
  const { getInteraction, getSnapshot, handleEvent, handleKeyboardInput, take } = created.value
  return { ok: true, value: {
    setup: () => setup,
    controller: {
      getInteraction,
      getSnapshot,
      handleEvent,
      handleKeyboardInput,
      syncControlledValues: (values) => take(values, (state) => machine.synchronize(setup, state, values)),
      configure: (next, values = {} as Values) => {
        const prepared = machine.prepare(next)
        return prepared.ok
          ? take(values, (state) => machine.synchronize(prepared.value, state, values), {
              interaction: next,
              commit: () => { setup = prepared.value },
            })
          : prepared
      },
    },
  } }
}
