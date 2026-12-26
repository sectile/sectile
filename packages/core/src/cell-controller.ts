/** What the controllers of a grid and a tree grid share: the values of their owner and the rules for their cells. */
import { choiceEligibility } from './choice-controller.js'
import type { InteractionStateInput } from './interaction.js'
import type {
  CellControlledParts,
  CellEditMode,
  CellOwnerInput,
  CellPolicies,
  CellState,
  CellStateInput,
} from './internal/state/cell.state.js'
import type { OwnedValues, OwnerPresence } from './owned-controller.js'
import type { Result, StableID } from './shared.js'
import type { Sequence } from './structures/sequence.js'

/** The values that the owner of a grid may hold. */
export interface CellValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly highlightedValue?: ID | null
  readonly editMode?: CellEditMode
}

export interface CellValueOptions<ID extends StableID = StableID> extends CellValues<ID> {
  readonly defaultValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  readonly defaultEditMode?: CellEditMode
}

export interface CellRules<ID extends StableID = StableID> extends InteractionStateInput {
  readonly policies?: CellPolicies<ID>
  readonly disabledItems?: readonly ID[]
}

/** The rules of the owner with the cells that it disables. A control that cannot save an edit drops it instead. */
export function cellPolicies<ID extends StableID>(
  domain: Pick<Sequence<ID>, 'contains'>,
  rules: CellRules<ID>,
): Result<CellPolicies<ID> & { readonly eligible: (id: ID) => boolean }> {
  const eligible = choiceEligibility(domain, rules)
  return eligible.ok
    ? { ok: true, value: Object.freeze({
        ...rules.policies,
        eligible: eligible.value,
        ...(rules.disabled === true || rules.readOnly === true ? { editLeave: 'cancel' as const } : {}),
      }) }
    : eligible
}

export function cellControlledParts<ID extends StableID>(options: CellValues<ID>): Required<CellControlledParts> {
  return {
    selected: options.value !== undefined,
    current: options.highlightedValue !== undefined,
    editMode: options.editMode !== undefined,
  }
}

/** What the application hears of the values, in the order in which it hears it. */
export interface CellNotices<ID extends StableID> {
  readonly value: (value: ID | null, previousValue: ID | null) => void
  readonly highlightedValue: (value: ID | null, previousValue: ID | null) => void
  readonly editMode: (value: CellEditMode, previousValue: CellEditMode) => void
}

/** A cursor and an edit that wait for the owner of one of them are told together, so the application knows of both. */
export function cellOwnedValues<ID extends StableID, State extends CellState<ID>>(
  controlled: Required<CellControlledParts>,
  notices: CellNotices<ID>,
): OwnedValues<State, CellValues<ID>> {
  return {
    value: {
      controlled: controlled.selected,
      read: (state) => state.selection.selected[0] ?? null,
      notify: notices.value,
    },
    highlightedValue: {
      controlled: controlled.current,
      yields: true,
      read: (state) => controlled.current ? state.cursor.current : (state.awaited ?? state.cursor).current,
      notify: notices.highlightedValue,
    },
    editMode: {
      controlled: controlled.editMode,
      yields: true,
      read: (state) => controlled.editMode ? state.editMode : (state.awaited ?? state).editMode,
      notify: notices.editMode,
    },
  }
}

/** The values that a grid starts with. */
export function cellStart<ID extends StableID>(
  options: CellValueOptions<ID>,
): Required<CellStateInput<ID>> {
  const { defaultValue = null, defaultHighlightedValue = null, defaultEditMode = 'navigation' } = options
  const { value = defaultValue, highlightedValue = defaultHighlightedValue, editMode = defaultEditMode } = options
  return { selected: value === null ? [] : [value], anchor: value, current: highlightedValue, editMode }
}

/** The values of the owner in the form of the rules. */
export function cellOwnerInput<ID extends StableID>(values: CellValues<ID> & OwnerPresence): CellOwnerInput<ID> {
  const { value, highlightedValue, editMode, focused } = values
  return {
    ...(value === undefined ? {} : { selected: value === null ? [] : [value] }),
    ...(highlightedValue === undefined ? {} : { current: highlightedValue }),
    ...(editMode === undefined ? {} : { editMode }),
    ...(focused === undefined ? {} : { focused }),
  }
}
