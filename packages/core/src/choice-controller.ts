/** The controller that listboxes, radios, tabs, toggles and checkboxes share in every host. */
import { tryCreateDisabledIdentitySet } from './adapter-runtime.js'
import { sameStableIDOrder } from './identity.js'
import type { InteractionStateInput } from './interaction.js'
import {
  reconcileChoiceState,
  synchronizeChoiceState,
  type ChoiceOwnerPolicies,
  type ChoiceState,
} from './internal/state/choice.state.js'
import {
  createOwnedController,
  type ControlHost,
  type OwnedController,
  type OwnedMachine,
  type OwnedValues,
  type SearchedController,
} from './owned-controller.js'
import type { RevisionSnapshot } from './revision.js'
import type { Result, StableID } from './shared.js'
import type { Sequence } from './structures/sequence.js'

/** What a host adds to a choice: how it reads its keys and how it names what the machine asks for. */
export type ChoiceHost<Input, Event, Command, Effect> = ControlHost<Input, Event, Command, Effect>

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
> extends OwnedController<ChoiceState<ID>, Event, Input, Effect> {
  readonly domain: Sequence<ID>
  /** Whether a person may use the item now: it is one of the items, not disabled, and the control is not either. */
  available(id: ID): boolean
  syncControlledValues(values: Values): Result<RevisionSnapshot<ChoiceState<ID>>>
}

export interface ChoiceMachine<ID extends StableID, Event, Command, Input>
  extends Pick<OwnedMachine<ChoiceState<ID>, Event, Command, Input, object>, 'name' | 'apply' | 'intent' | 'report' | 'refine' | 'search'> {
  readonly domain: Sequence<ID>
  readonly policies: ChoiceOwnerPolicies<ID>
  readonly create: (input: { readonly selected: readonly ID[]; readonly current: ID | null }) => Result<ChoiceState<ID>>
}

/** Joins the items that the owner disables with the rule that it supplies. */
export function choiceEligibility<ID extends StableID>(
  domain: Pick<Sequence<ID>, 'contains'>,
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
): Result<ChoiceController<ID, Event, Input, Effect> & SearchedController<Event, Input>> {
  const { value, defaultValue, highlightedValue, defaultHighlightedValue } = options
  return connectChoice(machine, options, host, {
    selected: value !== undefined ? value : defaultValue ?? [],
    current: highlightedValue !== undefined ? highlightedValue : defaultHighlightedValue ?? null,
    listOf: (given) => given,
    values: {
      value: {
        controlled: value !== undefined,
        read: (state) => state.selection.selected,
        same: sameStableIDOrder,
        notify: (next, previousValue) => { options.onValueChange?.(Object.freeze({ value: next, previousValue })) },
      },
      highlightedValue: {
        controlled: highlightedValue !== undefined,
        read: (state) => state.cursor.current,
        notify: (next, previousValue) => { options.onHighlightedValueChange?.(Object.freeze({ value: next, previousValue })) },
      },
    },
  })
}

export function createSingleChoiceController<ID extends StableID, Event, Command, Input, Effect>(
  machine: ChoiceMachine<ID, Event, Command, Input>,
  options: SingleChoiceValueOptions<ID> & InteractionStateInput,
  host: ChoiceHost<Input, Event, Command, Effect>,
): Result<ChoiceController<ID, Event, Input, Effect, SingleChoiceControlledValues<ID>>> {
  const { value, defaultValue, highlightedValue, defaultHighlightedValue } = options
  const chosen = value !== undefined ? value : defaultValue ?? null
  const listOf = (given: ID | null): readonly ID[] => given === null ? [] : [given]
  return connectChoice<ID, Event, Command, Input, Effect, ID | null>(machine, options, host, {
    selected: listOf(chosen),
    current: highlightedValue !== undefined
      ? highlightedValue
      : defaultHighlightedValue !== undefined ? defaultHighlightedValue : chosen,
    listOf,
    values: {
      value: {
        controlled: value !== undefined,
        read: (state) => state.selection.selected[0] ?? null,
        notify: (next) => { options.onValueChange?.(next) },
      },
      highlightedValue: {
        controlled: highlightedValue !== undefined,
        read: (state) => state.cursor.current,
        notify: (next) => { options.onHighlightedValueChange?.(next) },
      },
    },
  })
}

/** What the owner holds, in the form in which it gives and gets its value: one item or a list. */
interface OwnedChoice<ID extends StableID, Value> {
  readonly value?: Value
  readonly highlightedValue?: ID | null
}

interface ChoiceOwner<ID extends StableID, Value> {
  readonly selected: readonly ID[]
  readonly current: ID | null
  readonly listOf: (value: Value) => readonly ID[]
  readonly values: OwnedValues<ChoiceState<ID>, OwnedChoice<ID, Value>>
}

function connectChoice<ID extends StableID, Event, Command, Input, Effect, Value>(
  machine: ChoiceMachine<ID, Event, Command, Input>,
  interaction: InteractionStateInput,
  host: ChoiceHost<Input, Event, Command, Effect>,
  owner: ChoiceOwner<ID, Value>,
): Result<
  & ChoiceController<ID, Event, Input, Effect, OwnedChoice<ID, Value> & { readonly focused?: boolean }>
  & SearchedController<Event, Input>
> {
  const { domain, policies } = machine
  const { selected, current, listOf, values } = owner
  const controlled = { selected: values.value.controlled, current: values.highlightedValue.controlled }
  const created = createOwnedController({
    name: machine.name,
    initial: machine.create({ selected, current }),
    values,
    apply: machine.apply,
    reconcile: (previous, proposed) => ({ ok: true, value: reconcileChoiceState(domain, previous, proposed, controlled) }),
    intent: machine.intent,
    report: machine.report,
    refine: machine.refine,
    search: machine.search,
  }, interaction, host)
  if (!created.ok) return created
  const { follow, getInteraction, getSnapshot, handleEvent, handleKeyboardInput, search, take } = created.value
  return { ok: true, value: Object.freeze({
    domain,
    available: (id: ID) => !getInteraction().disabled && domain.contains(id) && policies.eligible?.(id) !== false,
    follow,
    getSnapshot,
    syncControlledValues: ({ focused, ...given }: OwnedChoice<ID, Value> & { readonly focused?: boolean }) => take(given, (state) => {
      const next = synchronizeChoiceState(domain, state, {
        ...(given.value === undefined ? {} : { selected: listOf(given.value) }),
        ...(given.highlightedValue === undefined ? {} : { current: given.highlightedValue }),
        ...(focused === undefined ? {} : { focused }),
      }, policies)
      return next.ok ? { ok: true, value: { state: next.value, commands: [] } } : next
    }),
    search,
    handleKeyboardInput,
    handleEvent,
  }) }
}
