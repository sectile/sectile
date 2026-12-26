/** A control with one value: whether a dialog is open, or whether a checkbox is checked. */
import type { InteractionIntent, InteractionState, InteractionStateInput } from './interaction.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import { createOwnedController, type ControlHost, type OwnedController, type PreviewedController } from './owned-controller.js'
import type { MachineUpdate, RevisionSnapshot } from './revision.js'
import type { Result } from './shared.js'

export interface ValueController<State, Event, Input, Command, Value>
  extends OwnedController<State, Event, Input, Command>, PreviewedController<State, Event> {
  /** Whether a person may use the control. */
  getInteraction(): InteractionState
  /** Says anew whether a person may use the control. The state stays as it is. */
  syncInteraction(input: InteractionStateInput): Result<InteractionState>
  /**
   * Takes the value that the owner holds, and does what the change asks for. An owner that answers from inside a
   * callback of the change answers the event that asked for it.
   */
  syncControlledValue(value: Value): Result<RevisionSnapshot<State>>
}

/** What a host adds to a control with one value. One that has no keys to translate leaves out all of it. */
export interface ValueHost<State, Event, Input, Command, Value>
  extends Partial<Omit<ControlHost<Input, Event, Command, Command, State>, 'toEffect' | 'toText'>> {
  /** Refuses a value that the host has no room for, before the control takes it. */
  readonly admit?: ((value: Value) => Result<unknown>) | undefined
}

export interface ValueMachine<State, Event, Command, Value> {
  readonly name: string
  readonly create: (value: Value) => Result<State>
  readonly read: (state: State) => Value
  readonly apply: (state: State, event: Event) => Result<MachineUpdate<State, Command>>
  /** The event that gives the control a value. */
  readonly toEvent: (value: Value) => Event
  /** Whether a command fits a state in which the owner kept the value. */
  readonly fits: (command: Command, value: Value) => boolean
  readonly intent: (event: Event, state: State) => InteractionIntent
  /** Tells the application of a command, once it has heard of the new value. */
  readonly report?: ((command: Command) => void) | undefined
}

export interface ValueOptions<Value> {
  /** The value that the owner holds, or undefined for a control that keeps it itself. */
  readonly value: Value | undefined
  readonly defaultValue: Value
  readonly onChange: ((value: Value) => void) | undefined
  readonly interaction: InteractionStateInput
}

export function createValueController<State, Event, Command extends object, Input, Value>(
  machine: ValueMachine<State, Event, Command, Value>,
  { value: held, defaultValue, onChange, interaction }: ValueOptions<Value>,
  { admit: admits, complete, ...host }: ValueHost<State, Event, Input, Command, Value>,
): Result<ValueController<State, Event, Input, Command, Value>> {
  const { name, read, apply } = machine
  const controlled = held !== undefined
  const admit = (state: Result<State>): Result<State> => {
    const admitted = state.ok ? admits?.(read(state.value)) : undefined
    return admitted === undefined || admitted.ok ? state : admitted
  }
  /** The event that the owner is asked about now. */
  let asked: Event | undefined
  const created = createOwnedController<State, Event, Command, Input, Command, { readonly value?: Value }>({
    name,
    initial: admit(machine.create(held ?? defaultValue)),
    values: {
      value: {
        controlled,
        read: read as (state: State) => Exclude<Value, undefined>,
        notify: (value) => { onChange?.(value) },
      },
    },
    apply,
    reconcile: (previous, proposed, event) => {
      asked = undefined
      const asks = controlled && !Object.is(read(previous), read(proposed))
      const kept = admit({ ok: true, value: asks ? previous : proposed })
      if (asks && kept.ok) asked = event
      return kept
    },
    fits: (command, state) => machine.fits(command, read(state)),
    intent: machine.intent,
    report: machine.report,
    // A key that leaves everything as it is means nothing here, as Escape in a dialog that is closed.
    refine: (event, state) => {
      const update = apply(state, event)
      return update.ok && update.value.state === state ? null : event
    },
  }, interaction, {
    toEvent: () => null,
    unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-input', message: `The ${name} takes no keys here.` }),
    ...host,
    toEffect: (command) => command,
    complete: (commands) => {
      asked = undefined
      complete?.(commands)
    },
  })
  if (!created.ok) return created
  const { follow, getInteraction, getSnapshot, handleEvent, handleKeyboardInput, preview, syncInteraction, take } = created.value
  return { ok: true, value: Object.freeze({
    follow,
    getInteraction,
    getSnapshot,
    preview,
    handleEvent,
    handleKeyboardInput,
    syncInteraction,
    syncControlledValue: (value: Value) => take({ value }, (state) => {
      const given = machine.create(value)
      if (!given.ok) return given
      if (Object.is(value, read(state))) return createMachineUpdate(state)
      const answered = asked === undefined ? undefined : apply(state, asked)
      const update = answered?.ok === true && Object.is(read(answered.value.state), value)
        ? answered
        : apply(state, machine.toEvent(value))
      if (!update.ok) return update
      const admitted = admit({ ok: true, value: update.value.state })
      return admitted.ok ? update : admitted
    }),
  }) }
}
