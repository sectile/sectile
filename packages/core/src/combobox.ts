import { choiceEligibility } from './choice-controller.js'
import type { InteractionStateInput } from './interaction.js'
import {
  applyComboboxEvent,
  comboboxCommandFits,
  comboboxIntent,
  reconcileComboboxState,
  synchronizeComboboxState,
  tryCreateComboboxItems,
  tryCreateComboboxState,
  type ComboboxCommand,
  type ComboboxEvent,
  type ComboboxItem,
  type ComboboxItems,
  type ComboboxPolicies,
  type ComboboxState,
} from './internal/composites/combobox.composite.js'
import { sameTextEditingState, type TextEditingState } from './internal/editing/text.editing.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ControlHost,
  type PreviewedController,
} from './owned-controller.js'
import type { Result, StableID } from './shared.js'

export {
  applyComboboxEvent,
  comboboxIntent,
  createComboboxItems,
  createComboboxState,
  reconcileComboboxState,
  synchronizeComboboxState,
  tryCreateComboboxItems,
  tryCreateComboboxState,
  type ComboboxCommand,
  type ComboboxControlledParts,
  type ComboboxEvent,
  type ComboboxItem,
  type ComboboxItems,
  type ComboboxOwnerInput,
  type ComboboxPolicies,
  type ComboboxState,
  type ComboboxStateInput,
  type ComboboxUpdate,
} from './internal/composites/combobox.composite.js'
export type { CursorState } from './internal/state/cursor.state.js'

/** The candidates of a combobox and the rules for them. */
export interface ComboboxConfiguration<ID extends StableID = StableID> extends InteractionStateInput {
  /**
   * The candidates in their order. Another array than before counts as an answer to what is searched, also when it holds
   * the same candidates, so its first match becomes the current one.
   */
  readonly items: readonly ComboboxItem<ID>[]
  /** Candidates that show and cannot be chosen. */
  readonly disabledItems?: readonly NoInfer<ID>[]
  readonly policies?: ComboboxPolicies<NoInfer<ID>>
}

/** What the owner holds now. Each value is given exactly when the control was created with it. */
export interface ComboboxControlledValues<ID extends StableID = StableID> {
  /** The chosen candidate, which the present candidates need not hold. */
  readonly value?: ID | null
  readonly inputState?: TextEditingState
  readonly open?: boolean
  /**
   * The current candidate. One that the owner only repeats follows the rules of the combobox, so its owner hears of the
   * first match that new candidates offer, and of none once the popup closes. A closed popup keeps one for its opening.
   */
  readonly highlightedValue?: ID | null
}

export interface ComboboxChange<Value> {
  readonly value: Value
  readonly previousValue: Value
}

export interface ComboboxControllerOptions<ID extends StableID = StableID>
  extends ComboboxConfiguration<ID>, ComboboxControlledValues<NoInfer<ID>> {
  readonly defaultValue?: NoInfer<ID> | null
  /** Defaults to the label of the value. */
  readonly defaultInputState?: TextEditingState
  readonly defaultOpen?: boolean
  /** Where the first opening starts. Every later one starts on the value. */
  readonly defaultHighlightedValue?: NoInfer<ID> | null
  readonly onValueChange?: (change: ComboboxChange<NoInfer<ID> | null>) => void
  /** Runs for a text that a person writes, and for one that names another value. */
  readonly onInputStateChange?: (change: ComboboxChange<TextEditingState>) => void
  /**
   * Runs for each text that is searched for, once it is in place, so that the owner can bring candidates. The text is
   * empty once nothing is searched any more, as after a choice.
   */
  readonly onSearch?: (query: string) => void
  readonly onOpenChange?: (change: ComboboxChange<boolean>) => void
  readonly onHighlightedValueChange?: (change: ComboboxChange<NoInfer<ID> | null>) => void
  /** Runs for a candidate that a person takes, also when it is the value already. */
  readonly onAccept?: (id: NoInfer<ID>) => void
}

/** What a host adds to a combobox: how it reads its keys, and what it knows about the popup. */
export interface ComboboxHost<ID extends StableID, Input, Effect>
  extends ControlHost<Input, ComboboxEvent<ID>, ComboboxCommand<ID>, Effect, ComboboxState<ID>> {
  /** Refuses an open state that the host has no room for, before the combobox takes the state. */
  readonly admit?: ((open: boolean) => Result<unknown>) | undefined
  /** Whether somebody refused the change of the open state that the running event makes. The rest of the event stands. */
  readonly keepsOpen?: (() => boolean) | undefined
}

/**
 * A combobox without a screen.
 *
 * An owner that holds the value answers a choice with `syncControlledValues`. The text names the new value once the
 * owner has taken it. An owner that holds the text repeats what it was told, and the text then goes on being searched.
 */
export interface ComboboxController<ID extends StableID, Input, Effect>
  extends ConfiguredController<ComboboxConfiguration<ID>, ComboboxState<ID>, ComboboxEvent<ID>, Input, Effect, ComboboxControlledValues<ID>>,
    PreviewedController<ComboboxState<ID>, ComboboxEvent<ID>> {
  /** Whether a candidate itself cannot be chosen, also in a combobox that is not disabled. Null for one that is not there. */
  isDisabled(id: ID): boolean | null
}

interface ComboboxSetup<ID extends StableID> {
  readonly items: ComboboxItems<ID>
  readonly policies: ComboboxPolicies<ID> & { readonly eligible: (id: ID) => boolean }
}

interface ComboboxValues<ID extends StableID> extends ComboboxControlledValues<ID> {
  readonly query?: string
}

export function createComboboxController<ID extends StableID, Input, Effect>(
  options: ComboboxControllerOptions<ID>,
  { admit: admits, keepsOpen, ...host }: ComboboxHost<ID, Input, Effect>,
): Result<ComboboxController<ID, Input, Effect>> {
  const { value, defaultValue = null, inputState, defaultInputState, open, defaultOpen = false, highlightedValue, defaultHighlightedValue } = options
  const controlled = {
    value: value !== undefined, text: inputState !== undefined, popupOpen: open !== undefined, current: highlightedValue !== undefined,
  }
  const readItems = createItemReader<ID>()
  const admit = (state: ComboboxState<ID>): Result<ComboboxState<ID>> => {
    const admitted = admits?.(state.popupOpen)
    return admitted === undefined || admitted.ok ? { ok: true, value: state } : admitted
  }
  /** What the owner of the text was asked for and has not answered yet. */
  let asked: ComboboxState<ID> | undefined
  /** Where the popup starts until it was open once, or was asked to open. The owner may bring other candidates before. */
  let start = controlled.current ? undefined : defaultHighlightedValue
  const answers = (text: TextEditingState, chosen: ID | null): boolean =>
    asked !== undefined && text.snapshot?.text === asked.text.snapshot.text && chosen === asked.value
    // An owner that takes a composed text as a written one has it searched at once.
    && (text.composition === null) === (asked.text.composition === null)
  const writes = (event: ComboboxEvent<ID>): boolean =>
    event === 'clear' || (typeof event === 'object' && event.type === 'text' && event.event.type !== 'select')
  const created = createConfiguredController<
    ComboboxConfiguration<ID>, ComboboxSetup<ID>, ComboboxState<ID>, ComboboxEvent<ID>, ComboboxCommand<ID>, Input, Effect, ComboboxValues<ID>
  >({
    name: 'combobox',
    prepare: ({ items: source, disabledItems, policies }) => {
      const items = readItems(source)
      if (!items.ok) return items
      const eligible = choiceEligibility(items.value.ids, {
        ...(disabledItems === undefined ? {} : { disabledItems }), ...(policies === undefined ? {} : { policies }),
      })
      return eligible.ok ? { ok: true, value: { items: items.value, policies: { ...policies, eligible: eligible.value } } } : eligible
    },
    create: ({ items, policies }) => {
      const text = inputState ?? defaultInputState, current = highlightedValue === undefined ? defaultHighlightedValue : highlightedValue
      const state = tryCreateComboboxState<ID>(items, {
        value: value === undefined ? defaultValue : value, popupOpen: open ?? defaultOpen,
        ...(text === undefined ? {} : { text }), ...(current === undefined ? {} : { current }),
      }, policies)
      return state.ok ? admit(state.value) : state
    },
    values: {
      value: {
        controlled: controlled.value, read: (state) => state.value,
        notify: (next, previousValue) => { options.onValueChange?.({ value: next, previousValue }) },
      },
      inputState: {
        controlled: controlled.text, read: (state) => state.text, same: sameTextEditingState, follows: true, writes,
        notify: (next, previousValue) => { options.onInputStateChange?.({ value: next, previousValue }) },
      },
      query: {
        controlled: false, read: (state) => state.query ?? '', follows: true,
        notify: (query) => { options.onSearch?.(query) },
      },
      open: {
        controlled: controlled.popupOpen, read: (state) => state.popupOpen,
        notify: (next, previousValue) => { if (keepsOpen?.() !== true) options.onOpenChange?.({ value: next, previousValue }) },
      },
      highlightedValue: {
        controlled: controlled.current, read: (state) => state.cursor.current, follows: true, yields: true,
        notify: (next, previousValue) => { options.onHighlightedValueChange?.({ value: next, previousValue }) },
      },
    },
    apply: ({ items, policies }, state, event) => applyComboboxEvent<ID>(items, state, event, policies),
    reconcile: ({ items }, previous, proposed, event) => {
      const refused = keepsOpen?.() === true
      if (proposed.popupOpen) start = undefined
      // Nobody will open a popup whose opening was refused, so there is no place to remember.
      const left = refused && !previous.popupOpen ? { ...proposed, popupOpen: false, cursor: previous.cursor } : proposed
      const kept = admit(reconcileComboboxState<ID>(items, previous, left, { ...controlled, popupOpen: controlled.popupOpen || refused }))
      const other = proposed.query !== previous.query || proposed.text.snapshot.text !== previous.text.snapshot.text
      if (kept.ok && controlled.text && (other || (asked !== undefined && writes(event)))) asked = proposed
      return kept
    },
    fits: comboboxCommandFits,
    intent: comboboxIntent,
    synchronize: ({ items, policies }, state, { value: next = state.value, inputState: text, open: popupOpen, highlightedValue: held }) => {
      const answered = text !== undefined && answers(text, next)
      const named = held === undefined && !state.popupOpen ? start : held, current = namedCandidate(items, state, named)
      const update = synchronizeComboboxState<ID>(items, state, {
        value: next,
        ...(text === undefined ? {} : { text }), ...(answered && asked !== undefined ? { query: asked.query } : {}),
        ...(popupOpen === undefined ? {} : { popupOpen }), ...(current === undefined ? {} : { current }),
      }, policies)
      if (!update.ok) return update
      const admitted = admit(update.value.state)
      if (!admitted.ok) return admitted
      if (!controlled.current) start = update.value.state.popupOpen ? undefined : named
      // An owner that repeats the text before has not answered yet.
      if (answered || (text !== undefined && text.snapshot.text !== state.text.snapshot.text)) asked = undefined
      return update
    },
    // Escape means nothing to a combobox whose popup is closed.
    refine: (event, { popupOpen }) => event === 'close' && !popupOpen ? null : event,
    report: (command) => { if (command.type === 'accept') options.onAccept?.(command.id) },
  }, options, host)
  if (!created.ok) return created
  const { controller: { search: _search, ...controller }, setup } = created.value
  return { ok: true, value: Object.freeze({
    ...controller,
    isDisabled: (id: ID) => setup().items.ids.contains(id) ? !setup().policies.eligible(id) : null,
  }) }
}

/** The candidate that an owner puts in the place of the current one, or undefined when the combobox decides on it. */
function namedCandidate<ID extends StableID>(
  items: ComboboxItems<ID>, { popupOpen, cursor: { current } }: ComboboxState<ID>, held: ID | null | undefined,
): ID | null | undefined {
  if (held === undefined || (held !== null && !items.ids.contains(held))) return undefined
  return held === current && (popupOpen || held === null) ? undefined : held
}

/** Reads the candidates of an owner, and gives the same ones for an array that has not changed. */
function createItemReader<ID extends StableID>(): (source: readonly ComboboxItem<ID>[]) => Result<ComboboxItems<ID>> {
  let last: { readonly source: readonly ComboboxItem<ID>[]; readonly items: ComboboxItems<ID> } | undefined
  return (source) => {
    if (last?.source === source && holdsItems(last.items, source)) return { ok: true, value: last.items }
    const items = tryCreateComboboxItems(source)
    if (items.ok) last = { source, items: items.value }
    return items
  }
}

function holdsItems<ID extends StableID>({ ids, labels }: ComboboxItems<ID>, source: readonly ComboboxItem<ID>[]): boolean {
  return ids.size === source.length && source.every(({ id, label }, index) => ids.at(index) === id && labels.get(id) === label)
}
