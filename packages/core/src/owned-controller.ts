/** A control without a screen: its state, its keys and events, and the values that its owner may hold. */
import { controlledShapeError, createSemanticController } from './adapter-runtime.js'
import type { CoreErrorCode } from './error-code.js'
import {
  requireInteraction,
  tryCreateInteractionState,
  type InteractionIntent,
  type InteractionState,
  type InteractionStateInput,
} from './interaction.js'
import type { TextSelectionInput } from './internal/editing/text.editing.js'
import { rejectRevisionInput, type MachineUpdate, type RevisionResult, type RevisionSnapshot } from './revision.js'
import type { Result, SectileError, StableID } from './shared.js'
import {
  createTypeaheadSession,
  tryCreateTypeahead,
  type TypeaheadOptions,
  type TypeaheadScope,
  type TypedKey,
} from './typeahead.js'

/** What a host adds to a control: how it reads its keys and how it names what the machine asks for. */
export interface ControlHost<Input, Event, Command, Effect, State = unknown> {
  /** The event that a key names in this state, or null for a key that means nothing here. */
  readonly toEvent: (input: Input, state: State) => Event | null
  readonly toEffect: (command: Command) => Effect
  /** The text that a key types, or null for a key that types none. A control finds items by it, if it does so at all. */
  readonly toText?: ((input: Input) => string | null) | undefined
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
export interface OwnedValue<State, Value, Event = unknown> {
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
  /**
   * Whether another value that the owner changes can change this one, as the text of a field that names its value. The
   * application then hears of it as well when the control keeps this value itself.
   */
  readonly follows?: boolean
  /**
   * The name of a value that decides on this one, as the items of a list decide on the chosen ones. An event that asks
   * the owner for another value of it says nothing of this one: the owner hears of this one once it has agreed.
   */
  readonly awaits?: string
  /**
   * Whether an event is a person writing this value. A field shows what is written before its owner has answered, so
   * going back to the value that the owner holds is news as well as long as the answer is out.
   */
  readonly writes?: (event: Event) => boolean
}

/** Every value that an owner can hold, in the order in which the application hears of a change. */
export type OwnedValues<State, Values extends object, Event = unknown> = {
  readonly [Name in keyof Values]-?: OwnedValue<State, Exclude<Values[Name], undefined>, Event>
}

/** How a control finds an item by the text that a person types. */
export interface OwnedSearch<State, Event> {
  /** The event that goes to the item found, a failure when there is none, or null for a key that is no text now. */
  readonly type: (key: TypedKey, state: State) => Result<Event> | null
  readonly end: () => void
}

/**
 * Prepares the search of a control that goes to the item found. `scopeOf` names the items to look through, or null for a
 * state in which there are none. A control whose owner puts other items in place keeps what a person has typed.
 */
export function createOwnedSearch<ID extends StableID, State>(
  first: TypeaheadOptions<ID> | undefined,
): (
  typeahead: TypeaheadOptions<ID> | undefined,
  scopeOf: (state: State) => TypeaheadScope<ID> | null,
) => Result<OwnedSearch<State, { readonly type: 'focus'; readonly id: ID }> | undefined> {
  const session = first?.session ?? createTypeaheadSession()
  return (typeahead, scopeOf) => {
    if (typeahead === undefined) return { ok: true, value: undefined }
    const created = tryCreateTypeahead<ID>({ ...typeahead, session: typeahead.session ?? session })
    if (!created.ok) return created
    const { type, end } = created.value
    return { ok: true, value: {
      type: (key, state) => {
        const scope = scopeOf(state), found = scope === null ? null : type(key, scope)
        return found?.ok === true ? { ok: true, value: { type: 'focus', id: found.value } } : found
      },
      end,
    } }
  }
}

export interface OwnedMachine<State, Event, Command, Input, Values extends object, Code extends string = CoreErrorCode> {
  readonly name: string
  readonly initial: Result<State, Code>
  readonly values: OwnedValues<State, Values, Event>
  readonly apply: (state: State, event: Event) => Result<MachineUpdate<State, Command>, Code>
  /** Keeps the parts that the owner holds and takes the others from the proposal. */
  readonly reconcile: (previous: State, proposed: State, event: Event) => Result<State, Code>
  /** Whether a command still fits a state in which the owner kept a part. One that does not is dropped. */
  readonly fits?: ((command: Command, state: State) => boolean) | undefined
  readonly intent: (event: Event, state: State) => InteractionIntent
  /** What the control itself does for a command, before the host and the application hear of it. */
  readonly execute?: ((command: Command) => void) | undefined
  /** Tells the application of a command, once it has heard of the new values and before the host is done. */
  readonly report?: ((command: Command) => void) | undefined
  /** What the event of a key becomes in this state. Null leaves the key to whatever is around the control. */
  readonly refine?: ((event: Event, state: State) => Event | null) | undefined
  /** The search that is in place now, for a control whose items have names to type. */
  readonly search?: (() => OwnedSearch<State, Event> | undefined) | undefined
}

export interface OwnedConfiguration {
  readonly interaction: InteractionStateInput
  /** Puts the new items and rules in the place of the old ones, right after the new state. */
  readonly commit: () => void
}

/**
 * A control that a host connects to a screen. How an event from inside a callback is ordered is told at
 * `SemanticController`. `Code` names what the rules of the control can refuse, beside what Core refuses itself.
 */
export interface OwnedController<State, Event, Input, Effect, Code extends string = CoreErrorCode> {
  getSnapshot(): RevisionSnapshot<State>
  /** Runs the listener for every new state, before the application hears of the change. Returns the way to stop it. */
  follow(listener: () => void): () => void
  handleKeyboardInput(input: Input, expectedRevision?: number): RevisionResult<State, Effect, CoreErrorCode | Code>
  handleEvent(event: Event, expectedRevision?: number): RevisionResult<State, Effect, CoreErrorCode | Code>
}

/** A control whose items a person finds by typing their names. */
export interface SearchedController<Event, Input> {
  /**
   * Takes a key that types a part of a name, for a host that sends events itself: the event that goes to the item
   * found, or a failure when there is none. Null for every other key; one that means something here ends the search.
   * `handleKeyboardInput` does this too.
   */
  search(input: Input): Result<Event> | null
}

/** A control whose host asks somebody before it sends an event, such as whether a dialog may close. */
export interface PreviewedController<State, Event, Code extends string = CoreErrorCode> {
  /** Where an event leads from the present state, which stays as it is. Fails where `handleEvent` refuses the event. */
  preview(event: Event): Result<State, CoreErrorCode | Code>
}

export interface OwnedRuntime<State, Event, Command, Input, Effect, Values extends object, Code extends string = CoreErrorCode>
  extends OwnedController<State, Event, Input, Effect, Code>, PreviewedController<State, Event, Code>, SearchedController<Event, Input> {
  /** Whether a person may use the control, and whether they may change something in it. */
  getInteraction(): InteractionState
  /** Says anew whether a person may use the control. The state stays as it is. */
  syncInteraction(input: InteractionStateInput): Result<InteractionState>
  /**
   * Takes the state that `values` lead to. Each value is given exactly when the owner holds it. A new configuration
   * comes with the values that belong to it, so items and values never have to arrive in a certain order. It may also
   * bring another value for one that the control keeps itself. Values that change nothing make no new revision.
   */
  take(
    values: Values,
    step: (state: State) => Result<MachineUpdate<State, Command>, Code>,
    configuration?: OwnedConfiguration,
  ): Result<RevisionSnapshot<State>, CoreErrorCode | Code>
}

export function createOwnedController<
  State, Event, Command, Input, Effect, Values extends object, Code extends string = CoreErrorCode,
>(
  machine: OwnedMachine<State, Event, Command, Input, Values, Code>,
  input: InteractionStateInput,
  host: ControlHost<Input, Event, Command, Effect, State>,
): Result<OwnedRuntime<State, Event, Command, Input, Effect, Values, Code>, CoreErrorCode | Code> {
  const created = tryCreateInteractionState(input)
  if (!created.ok) return created
  let interaction = created.value
  const names = Object.keys(machine.values) as (keyof Values & string)[]
  const owned = names.map((name) => ({ name, value: machine.values[name] as unknown as OwnedValue<State, unknown, Event> }))
  const controlled = Object.fromEntries(owned.map(({ name, value }) => [name, value.controlled])) as
    Readonly<Record<keyof Values & string, boolean>>
  const same = (value: OwnedValue<State, unknown, Event>, left: unknown, right: unknown): boolean =>
    Object.is(left, right) || value.same?.(left, right) === true
  const { execute, report } = machine
  const { publishEffect, complete } = host
  /** What the event that is being told has left in place. */
  let settled: State
  /** The written values that the owner was asked for and has not answered yet. */
  const written = new Map<string, unknown>()
  const built = createSemanticController<State, Event, Command, Effect, Code>({
    initial: machine.initial,
    reducer: machine.apply,
    reconcile: (previous, proposed, event) => {
      const kept = machine.reconcile(previous, proposed, event)
      if (kept.ok) settled = kept.value
      return kept
    },
    fits: machine.fits,
    // An owner is asked for what the event proposes. A value that the control keeps itself is told as it has become.
    notify: owned.map(({ name, value }) => {
      const basis = owned.find((other) => other.name === value.awaits)?.value
      return (previous: State, proposed: State, event: Event) => {
        if (basis?.controlled === true && !same(basis, basis.read(previous), basis.read(proposed))) return
        const held = value.read(previous), after = value.read(value.controlled ? proposed : settled)
        const writes = value.controlled && value.writes?.(event) === true
        const before = writes && written.has(name) ? written.get(name) : held
        if (same(value, held, after) && same(value, before, after)) return
        if (writes) written.set(name, after)
        value.notify(after, before)
      }
    }),
    toEffect: host.toEffect,
    execute, publishEffect, report, complete,
    interaction,
    interactionIntent: machine.intent,
  })
  if (!built.ok) return built
  const runtime = built.value
  const searchFor = (key: Input, named: Event | null, state: State): Result<Event> | null => {
    const search = interaction.disabled ? undefined : machine.search?.()
    if (search === undefined) return null
    const text = host.toText?.(key) ?? null
    const found = text === null ? null : search.type({ text, acts: named !== null }, state)
    if (found === null && named !== null) search.end()
    return found
  }
  const eventOf = (key: Input, state: State): Result<Event> => {
    const named = host.toEvent(key, state)
    // A person can always get out of something, also of a control that was disabled meanwhile.
    const leaves = named !== null && machine.intent(named, state) === 'configure'
    const permitted = requireInteraction(interaction, leaves ? 'configure' : 'navigate')
    if (!permitted.ok) return permitted
    const found = searchFor(key, named, state)
    if (found !== null) return found
    const event = named === null || machine.refine === undefined ? named : machine.refine(named, state)
    return event === null ? { ok: false, error: host.unsupported(key, machine.name) } : { ok: true, value: event }
  }
  return { ok: true, value: {
    follow: runtime.follow,
    search: (key) => {
      runtime.settle()
      const { state } = runtime.getSnapshot()
      const found = runtime.compute<Result<Event> | null, never>(
        () => ({ ok: true, value: searchFor(key, host.toEvent(key, state), state) }),
      )
      return found.ok ? found.value : found
    },
    getInteraction: () => interaction,
    syncInteraction: (next) => {
      const taken = runtime.syncInteraction(next)
      if (taken.ok) interaction = taken.value
      return taken
    },
    getSnapshot: runtime.getSnapshot,
    preview: (event) => {
      runtime.settle()
      const { state } = runtime.getSnapshot()
      return runtime.compute<State, CoreErrorCode | Code>(() => {
        const permitted = requireInteraction(interaction, machine.intent(event, state))
        const update = permitted.ok ? machine.apply(state, event) : permitted
        return update.ok ? { ok: true, value: update.value.state } : update
      })
    },
    handleEvent: runtime.handle,
    handleKeyboardInput: (key, expectedRevision) => {
      // A key means what it does in the state that the application already knows.
      runtime.settle()
      const snapshot = runtime.getSnapshot(), event = runtime.compute(() => eventOf(key, snapshot.state))
      return event.ok ? runtime.handle(event.value, expectedRevision) : rejectRevisionInput(snapshot, event.error)
    },
    take: (values, step, configuration) => {
      const given = values as Partial<Readonly<Record<keyof Values & string, unknown>>>
      const error = controlledShapeError(machine.name, controlled, configuration === undefined
        ? given
        : Object.fromEntries(names.map((name) => [name, controlled[name] ? given[name] : undefined])) as typeof given)
      if (error !== null) return { ok: false, error }
      const next = configuration === undefined ? created : tryCreateInteractionState(configuration.interaction)
      if (!next.ok) return next
      const accepted = runtime.getSnapshot()
      const update = runtime.compute(() => step(accepted.state))
      if (!update.ok) return update
      const { state, commands } = update.value
      for (const name of names) if (controlled[name] && given[name] !== undefined) written.delete(name)
      const notices = owned.flatMap(({ name, value }) => {
        if (value.controlled ? value.yields !== true : value.follows !== true || given[name] !== undefined) return []
        const known = value.controlled ? given[name] : value.read(accepted.state), kept = value.read(state)
        return same(value, known, kept) ? [] : [() => { value.notify(kept, known) }]
      })
      if (state === accepted.state && configuration === undefined && notices.length === 0) return { ok: true, value: accepted }
      const effects = Object.freeze(commands.map(host.toEffect))
      return runtime.replace({ ok: true, value: state }, {
        commit: () => {
          if (configuration === undefined) return
          interaction = next.value
          runtime.syncInteraction(interaction)
          configuration.commit()
        },
        // An update that asks for nothing and that the owner knows all of has nothing to say.
        ...(effects.length === 0 && notices.length === 0 ? {} : {
          notices: [
            ...commands.flatMap((command, index) => [
              () => { execute?.(command) },
              () => { publishEffect?.(effects[index] as Effect) },
            ]),
            ...notices,
            ...commands.map((command) => () => { report?.(command) }),
          ],
        }),
        ...(effects.length === 0 || complete === undefined ? {} : { complete: () => { complete(effects) } }),
      })
    },
  } }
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
export interface ConfiguredMachine<
  Configuration, Setup, State, Event, Command, Values extends object, Code extends string = CoreErrorCode,
> extends Pick<OwnedMachine<State, Event, Command, unknown, Values>, 'name' | 'values' | 'fits' | 'intent' | 'execute' | 'report' | 'refine'> {
  /** Checks a configuration and makes from it what the rules need. */
  readonly prepare: (configuration: Configuration) => Result<Setup, Code>
  readonly create: (setup: Setup) => Result<State, Code>
  readonly apply: (setup: Setup, state: State, event: Event) => Result<MachineUpdate<State, Command>, Code>
  readonly reconcile: (setup: Setup, previous: State, proposed: State, event: Event) => Result<State, Code>
  /** Takes the values of the owner for these items, which may be other ones than the state was made for. */
  readonly synchronize: (setup: Setup, state: State, values: Values & HostPresence) => Result<MachineUpdate<State, Command>, Code>
  readonly search?: ((setup: Setup) => OwnedSearch<State, Event> | undefined) | undefined
}

export interface ConfiguredController<
  Configuration, State, Event, Input, Effect, Values extends object, Code extends string = CoreErrorCode,
> extends OwnedController<State, Event, Input, Effect, Code> {
  /** Whether a person may use the control, and whether they may change something in it. */
  getInteraction(): InteractionState
  /** Takes the values that the owner holds. Each value is given exactly when the control was created with it. */
  syncControlledValues(values: Values & HostPresence): Result<RevisionSnapshot<State>, CoreErrorCode | Code>
  /**
   * Puts other items and rules in the place of the old ones, together with the values that belong to them. What a
   * configuration leaves out takes its default. A person keeps the place, and an edit goes on, as far as the new items
   * allow it. A value that the control keeps itself stays too, unless another one is given with the items, such as one
   * that had to wait for its item.
   */
  configure(configuration: Configuration, values?: Values & HostPresence): Result<RevisionSnapshot<State>, CoreErrorCode | Code>
}

export interface ConfiguredRuntime<
  Configuration, Setup, State, Event, Input, Effect, Values extends object, Code extends string = CoreErrorCode,
> {
  readonly controller: ConfiguredController<Configuration, State, Event, Input, Effect, Values, Code>
    & PreviewedController<State, Event, Code> & SearchedController<Event, Input>
  /** The items and rules that are in place now. */
  setup(): Setup
}

export function createConfiguredController<
  Configuration extends InteractionStateInput, Setup, State, Event, Command, Input, Effect, Values extends object,
  Code extends string = CoreErrorCode,
>(
  machine: ConfiguredMachine<Configuration, Setup, State, Event, Command, Values, Code>,
  configuration: Configuration,
  host: ControlHost<Input, Event, Command, Effect, State>,
): Result<ConfiguredRuntime<Configuration, Setup, State, Event, Input, Effect, Values, Code>, CoreErrorCode | Code> {
  const first = machine.prepare(configuration)
  if (!first.ok) return first
  let setup = first.value
  const created = createOwnedController<State, Event, Command, Input, Effect, Values, Code>({
    name: machine.name,
    initial: machine.create(setup),
    values: machine.values,
    apply: (state, event) => machine.apply(setup, state, event),
    reconcile: (previous, proposed, event) => machine.reconcile(setup, previous, proposed, event),
    fits: machine.fits,
    intent: machine.intent,
    execute: machine.execute,
    report: machine.report,
    refine: machine.refine,
    search: () => machine.search?.(setup),
  }, configuration, host)
  if (!created.ok) return created
  const { follow, getInteraction, getSnapshot, handleEvent, handleKeyboardInput, preview, search, take } = created.value
  return { ok: true, value: {
    setup: () => setup,
    controller: {
      follow,
      getInteraction,
      getSnapshot,
      preview,
      handleEvent,
      handleKeyboardInput,
      search,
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
