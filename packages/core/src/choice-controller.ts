/** The controller that listboxes, radios, tabs, toggles and checkboxes share in every host. */
import {
  controlledShapeError,
  createSemanticController,
  tryCreateDisabledIdentitySet,
  type SemanticController,
} from './adapter-runtime.js'
import { sameStableIDOrder } from './identity.js'
import {
  requireInteraction,
  tryCreateInteractionState,
  type InteractionIntent,
  type InteractionState,
  type InteractionStateInput,
} from './interaction.js'
import {
  reconcileChoiceState,
  synchronizeChoiceState,
  type ChoiceControlledParts,
  type ChoiceOwnerPolicies,
  type ChoiceState,
} from './internal/state/choice.state.js'
import { rejectRevisionInput, type RevisionResult, type RevisionSnapshot } from './revision.js'
import type { Result, SectileError, StableID } from './shared.js'
import type { Sequence } from './structures/sequence.js'

/** What a host adds to a choice: how it reads its keys and how it names what the machine asks for. */
export interface ChoiceHost<Input, Event, Command, Effect> {
  /** The event that a key names, or null for a key that means nothing here. */
  readonly toEvent: (input: Input) => Event | null
  readonly toEffect: (command: Command) => Effect
  /** Refuses a key that means nothing here. `name` is the name of the control. */
  readonly unsupported: (input: Input, name: string) => SectileError
  /** Runs for each effect of an accepted event, before the application hears of the change. */
  readonly publishEffect?: ((effect: Effect) => void) | undefined
  /** Runs once an accepted event has been published, also when a callback of the application failed. */
  readonly complete?: ((effects: readonly Effect[]) => void) | undefined
}

export interface ChoiceItemOptions<ID extends StableID = StableID> {
  readonly disabledItems?: readonly ID[]
  readonly policies?: { readonly eligible?: (id: ID) => boolean }
}

export interface ChoiceValueOptions<ID extends StableID = StableID> {
  readonly value?: readonly ID[]
  readonly defaultValue?: readonly ID[]
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  readonly onValueChange?: (change: ChoiceValueChange<ID>) => void
  readonly onHighlightedValueChange?: (change: ChoiceHighlightChange<ID>) => void
}

/** What the owner holds now. Each value is given exactly when the control was created with it. */
export interface ChoiceControlledValues<ID extends StableID = StableID> {
  readonly value?: readonly ID[]
  readonly highlightedValue?: ID | null
  /** Whether the control holds the focus. The highlight then stays where the person put it. */
  readonly focused?: boolean
}

export interface ChoiceValueChange<ID extends StableID = StableID> {
  readonly value: readonly ID[]
  readonly previousValue: readonly ID[]
}

export interface ChoiceHighlightChange<ID extends StableID = StableID> {
  readonly value: ID | null
  readonly previousValue: ID | null
}

/** The values of a control that chooses one item, whose owner gives an item or null instead of a list. */
export interface SingleChoiceValueOptions<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly defaultValue?: ID | null
  readonly highlightedValue?: ID | null
  /** The item that the control is entered at. Defaults to the chosen item. */
  readonly defaultHighlightedValue?: ID | null
  readonly onValueChange?: (value: ID | null) => void
  readonly onHighlightedValueChange?: (value: ID | null) => void
}

/** What the owner holds now. Each value is given exactly when the control was created with it. */
export interface SingleChoiceControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly highlightedValue?: ID | null
  /** Whether the control holds the focus. The highlight then stays where the person put it. */
  readonly focused?: boolean
}

/** A choice without a screen: the state, the values of its owner, and the keys and events of its host. */
export interface ChoiceController<
  ID extends StableID,
  Event,
  Input,
  Effect,
  Values = ChoiceControlledValues<ID>,
> {
  readonly domain: Sequence<ID>
  /** Whether a person may use the item now: it is one of the items, not disabled, and the control is not either. */
  available(id: ID): boolean
  getSnapshot(): RevisionSnapshot<ChoiceState<ID>>
  syncControlledValues(values: Values): Result<RevisionSnapshot<ChoiceState<ID>>>
  handleKeyboardInput(input: Input, expectedRevision?: number): RevisionResult<ChoiceState<ID>, Effect>
  handleEvent(event: Event, expectedRevision?: number): RevisionResult<ChoiceState<ID>, Effect>
}

export interface ChoiceMachine<ID extends StableID, Event, Command, Input> {
  readonly name: string
  readonly domain: Sequence<ID>
  readonly policies: ChoiceOwnerPolicies<ID>
  readonly create: (input: { readonly selected: readonly ID[]; readonly current: ID | null }) => Result<ChoiceState<ID>>
  readonly apply: (state: ChoiceState<ID>, event: Event) => Result<{
    readonly state: ChoiceState<ID>
    readonly commands: readonly Command[]
  }>
  readonly intent: (event: Event) => InteractionIntent
  /** What the event of a key becomes in this state. Null leaves the key to whatever is around the control. */
  readonly refine?: ((event: Event, state: ChoiceState<ID>) => Event | null) | undefined
  /** Reads a key that names no event, such as a letter that searches. Null means that it is no such key. */
  readonly search?: ((input: Input, state: ChoiceState<ID>) => Result<Event> | null) | undefined
}

/** Joins the items that the owner disables with the rule that it supplies. */
export function choiceEligibility<ID extends StableID>(
  domain: Sequence<ID>,
  options: ChoiceItemOptions<ID>,
): Result<(id: ID) => boolean> {
  const disabled = tryCreateDisabledIdentitySet(domain, options.disabledItems)
  if (!disabled.ok) return disabled
  const supplied = options.policies?.eligible
  return { ok: true, value: (id) => !disabled.value.has(id) && (supplied?.(id) ?? true) }
}

export function createChoiceController<ID extends StableID, Event, Command, Input, Effect>(
  machine: ChoiceMachine<ID, Event, Command, Input>,
  options: ChoiceValueOptions<ID> & InteractionStateInput,
  host: ChoiceHost<Input, Event, Command, Effect>,
): Result<ChoiceController<ID, Event, Input, Effect>> {
  const interaction = tryCreateInteractionState(options)
  if (!interaction.ok) return interaction
  const { value, defaultValue, highlightedValue, defaultHighlightedValue } = options
  const controlled = { selected: value !== undefined, current: highlightedValue !== undefined }
  const runtime = createSemanticController<ChoiceState<ID>, Event, Command, Effect>({
    initial: machine.create({
      selected: value !== undefined ? value : defaultValue ?? [],
      current: highlightedValue !== undefined ? highlightedValue : defaultHighlightedValue ?? null,
    }),
    reducer: machine.apply,
    reconcile: (previous, proposed) => ({
      ok: true,
      value: reconcileChoiceState(machine.domain, previous, proposed, controlled),
    }),
    notify: [
      (previous, proposed) => {
        const before = previous.selection.selected, after = proposed.selection.selected
        if (before === after || sameStableIDOrder(before, after)) return
        options.onValueChange?.(Object.freeze({ value: after, previousValue: before }))
      },
      (previous, proposed) => {
        const before = previous.cursor.current, after = proposed.cursor.current
        if (before !== after) options.onHighlightedValueChange?.(Object.freeze({ value: after, previousValue: before }))
      },
    ],
    toEffect: host.toEffect,
    ...(host.publishEffect === undefined ? {} : { publishEffect: host.publishEffect }),
    ...(host.complete === undefined ? {} : { complete: host.complete }),
    interaction: interaction.value,
    interactionIntent: machine.intent,
  })
  return runtime.ok
    ? { ok: true, value: new RevisionedChoiceController({ machine, host, controlled, interaction: interaction.value }, runtime.value) }
    : runtime
}

export function createSingleChoiceController<ID extends StableID, Event, Command, Input, Effect>(
  machine: ChoiceMachine<ID, Event, Command, Input>,
  options: SingleChoiceValueOptions<ID> & InteractionStateInput,
  host: ChoiceHost<Input, Event, Command, Effect>,
): Result<ChoiceController<ID, Event, Input, Effect, SingleChoiceControlledValues<ID>>> {
  const { value, defaultValue, highlightedValue, defaultHighlightedValue, disabled, readOnly } = options
  const chosen = value !== undefined ? value : defaultValue ?? null
  const controller = createChoiceController(machine, {
    ...(disabled === undefined ? {} : { disabled }),
    ...(readOnly === undefined ? {} : { readOnly }),
    ...(value === undefined ? { defaultValue: listOf(chosen) } : { value: listOf(value) }),
    ...(highlightedValue === undefined ? {} : { highlightedValue }),
    defaultHighlightedValue: defaultHighlightedValue !== undefined ? defaultHighlightedValue : chosen,
    onValueChange: (change) => { options.onValueChange?.(change.value[0] ?? null) },
    onHighlightedValueChange: (change) => { options.onHighlightedValueChange?.(change.value) },
  }, host)
  if (!controller.ok) return controller
  const inner = controller.value
  return { ok: true, value: Object.freeze({
    domain: inner.domain,
    available: (id: ID) => inner.available(id),
    getSnapshot: () => inner.getSnapshot(),
    syncControlledValues: ({ value: next, ...values }: SingleChoiceControlledValues<ID>) =>
      inner.syncControlledValues(next === undefined ? values : { ...values, value: listOf(next) }),
    handleKeyboardInput: (input: Input, expectedRevision?: number) => inner.handleKeyboardInput(input, expectedRevision),
    handleEvent: (event: Event, expectedRevision?: number) => inner.handleEvent(event, expectedRevision),
  }) }
}

interface ChoiceControllerParts<ID extends StableID, Event, Command, Input, Effect> {
  readonly machine: ChoiceMachine<ID, Event, Command, Input>
  readonly host: ChoiceHost<Input, Event, Command, Effect>
  readonly controlled: Required<ChoiceControlledParts>
  readonly interaction: InteractionState
}

class RevisionedChoiceController<ID extends StableID, Event, Command, Input, Effect>
implements ChoiceController<ID, Event, Input, Effect> {
  public readonly domain: Sequence<ID>
  readonly #parts: ChoiceControllerParts<ID, Event, Command, Input, Effect>
  readonly #runtime: SemanticController<ChoiceState<ID>, Event, Effect>

  public constructor(
    parts: ChoiceControllerParts<ID, Event, Command, Input, Effect>,
    runtime: SemanticController<ChoiceState<ID>, Event, Effect>,
  ) {
    this.domain = parts.machine.domain
    this.#parts = parts
    this.#runtime = runtime
  }

  public available(id: ID): boolean {
    const { machine, interaction } = this.#parts
    return !interaction.disabled && machine.domain.contains(id) && machine.policies.eligible?.(id) !== false
  }

  public getSnapshot(): RevisionSnapshot<ChoiceState<ID>> { return this.#runtime.getSnapshot() }

  public syncControlledValues(values: ChoiceControlledValues<ID>): Result<RevisionSnapshot<ChoiceState<ID>>> {
    const { machine, controlled } = this.#parts
    const error = controlledShapeError(
      machine.name, { value: controlled.selected, highlightedValue: controlled.current }, values,
    )
    if (error !== null) return { ok: false, error }
    return this.#runtime.replace(synchronizeChoiceState(machine.domain, this.#runtime.getSnapshot().state, {
      ...(values.value === undefined ? {} : { selected: values.value }),
      ...(values.highlightedValue === undefined ? {} : { current: values.highlightedValue }),
      ...(values.focused === undefined ? {} : { focused: values.focused }),
    }, machine.policies))
  }

  public handleKeyboardInput(
    input: Input,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<ChoiceState<ID>, Effect> {
    const { machine, host, interaction } = this.#parts
    const snapshot = this.#runtime.getSnapshot()
    const permitted = requireInteraction(interaction, 'navigate')
    if (!permitted.ok) return rejectRevisionInput(snapshot, permitted.error)
    const named = host.toEvent(input)
    const event = named === null || machine.refine === undefined ? named : machine.refine(named, snapshot.state)
    if (event !== null) return this.handleEvent(event, expectedRevision)
    const found = named === null ? machine.search?.(input, snapshot.state) ?? null : null
    if (found === null) return rejectRevisionInput(snapshot, host.unsupported(input, machine.name))
    return found.ok ? this.handleEvent(found.value, expectedRevision) : rejectRevisionInput(snapshot, found.error)
  }

  public handleEvent(
    event: Event,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<ChoiceState<ID>, Effect> {
    return this.#runtime.handle(event, expectedRevision)
  }
}

function listOf<ID extends StableID>(value: ID | null): readonly ID[] {
  return value === null ? [] : [value]
}
