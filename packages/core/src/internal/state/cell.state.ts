/** The cursor, the selection and the edit that a grid and a tree grid keep over their cells. */
import type {
  AxisBoundaryPolicy,
  GridDirection,
  InteractionIntent,
  Result,
  ScanOptions,
  SectileError,
  StableID,
} from '../../shared.js'
import { scanGridAxis, type Grid } from '../../structures/grid.js'
import type { Sequence } from '../../structures/sequence.js'
import { asTransitionRejection, fail, isStableID, ok, rejectTransition } from '../kernel/foundation.js'
import { findEligibleFromEdge } from '../kernel/indexed-sequence.js'
import { createMachineUpdate, type MachineUpdate } from '../kernel/machine.js'
import { firstUsable, keepSelection, takeSelection } from './choice.state.js'
import { createCursorState, type CursorState } from './cursor.state.js'
import {
  createSelectionState,
  selectOne,
  type SelectionSnapshotInput,
  type SelectionState,
} from './selection.state.js'

export type CellEditMode = 'navigation' | 'editing'
/** A cursor move beyond one step: the first or last eligible cell of the cursor row, or of all cells. */
export type CellEdgeEvent = 'row-start' | 'row-end' | 'first' | 'last'
/**
 * What a running edit becomes when the person goes elsewhere. `commit` saves it, `cancel` drops it, and `keep` leaves
 * it open and refuses to go.
 */
export type CellEditLeave = 'commit' | 'cancel' | 'keep'

/** The events that a grid and a tree grid share. `leave` says that the focus went out of the control. */
export type CellEvent<ID extends StableID = StableID> =
  | GridDirection
  | CellEdgeEvent
  | 'select'
  | 'start-edit'
  | 'commit-edit'
  | 'cancel-edit'
  | 'leave'
  | { readonly type: 'focus' | 'select' | 'start-edit'; readonly id: ID }

export type CellCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus' | 'begin-edit' | 'commit-edit'; readonly id: ID }
  /** The reason is given when the cell itself is gone, so there is no place left to put its old value back. */
  | { readonly type: 'cancel-edit'; readonly id: ID; readonly reason?: 'cell-removed' }

/** Where the cursor and the edit go once the owner, who holds one of the two, has agreed. */
export interface CellTarget<ID extends StableID = StableID> {
  readonly current: ID
  readonly editMode: CellEditMode
}

export interface CellState<ID extends StableID = StableID> {
  readonly cursor: CursorState<ID>
  readonly selection: SelectionState<ID>
  readonly editMode: CellEditMode
  /** Only there while a move of the cursor and an edit that belongs to it wait for the answer of the owner. */
  readonly awaited?: CellTarget<ID>
}

export interface CellStateInput<ID extends StableID = StableID> extends SelectionSnapshotInput<ID> {
  readonly current?: ID | null
  readonly editMode?: CellEditMode
}

export interface CellPolicies<ID extends StableID = StableID> {
  readonly eligible?: (id: ID) => boolean
  readonly boundary?: AxisBoundaryPolicy
  readonly maxScan?: number
  /** What a running edit becomes when the person goes elsewhere. Defaults to `commit`. */
  readonly editLeave?: CellEditLeave
  /** Whether the text in the editor of the cell may be saved. An edit that may not be saved stays open. */
  readonly editValid?: (id: ID) => boolean
}

/** What the owner of a grid gives. A part that is left out follows the rule of the control. */
export interface CellOwnerInput<ID extends StableID = StableID> {
  readonly selected?: readonly ID[]
  readonly current?: ID | null
  readonly editMode?: CellEditMode
  /** Whether the control holds the focus. The cursor then stays where the person put it. */
  readonly focused?: boolean
}

/** The parts that the owner holds, so a proposal cannot change them. */
export interface CellControlledParts {
  readonly selected?: boolean
  readonly current?: boolean
  readonly editMode?: boolean
}

export interface CellParts<ID extends StableID> {
  readonly cursor: CursorState<ID>
  readonly selection: SelectionState<ID>
  readonly editMode: CellEditMode
  readonly awaited?: CellTarget<ID> | undefined
}

/** The cells that a person can reach now, and the state that belongs to them. */
export interface CellSurface<ID extends StableID, State extends CellState<ID>> {
  readonly name: 'grid' | 'tree-grid'
  readonly grid: Grid<ID>
  /** The shown cells in reading order. */
  readonly cells: Sequence<ID>
  readonly rowCount: number
  /** The row of `grid` that is shown at this place. */
  readonly rowAt: (place: number) => number
  /** The place of a row of `grid`, or null while it is hidden. */
  readonly placeOf: (row: number) => number | null
  /** The shown rows that can stand in for a row: the row itself, then those that it belongs to, nearest first. */
  readonly standIns: (row: number) => readonly number[]
  /** The state with these parts. A state that already has them is given back as it is. */
  readonly create: (parts: CellParts<ID>) => State
}

/** Whether a state already has the parts, so nothing new has to be made. */
export function hasCellParts<ID extends StableID>(state: CellState<ID>, parts: CellParts<ID>): boolean {
  return state.cursor === parts.cursor && state.selection === parts.selection
    && state.editMode === parts.editMode && state.awaited === parts.awaited
}

export function isCellEdgeEvent(value: unknown): value is CellEdgeEvent {
  return value === 'row-start' || value === 'row-end' || value === 'first' || value === 'last'
}

export function isCellEvent<ID extends StableID>(value: unknown): value is CellEvent<ID> {
  if (typeof value === 'string') {
    return isCellEdgeEvent(value)
      || value === 'left' || value === 'right' || value === 'up' || value === 'down'
      || value === 'select' || value === 'start-edit' || value === 'commit-edit' || value === 'cancel-edit'
      || value === 'leave'
  }
  return typeof value === 'object' && value !== null && 'type' in value && 'id' in value && isStableID(value.id)
    && (value.type === 'focus' || value.type === 'select' || value.type === 'start-edit')
}

/** Whether an event moves, changes something, or gets out of an edit, which every control lets the person do. */
export function cellIntent(event: CellEvent): InteractionIntent {
  switch (typeof event === 'object' ? event.type : event) {
    case 'select':
    case 'start-edit':
    case 'commit-edit':
      return 'mutate'
    case 'cancel-edit':
    case 'leave':
      return 'configure'
    default:
      return 'navigate'
  }
}

export function checkCellPolicies<ID extends StableID>(
  name: 'grid' | 'tree-grid',
  policies: CellPolicies<ID>,
): SectileError | null {
  const { boundary, eligible, editLeave, editValid } = policies
  if (boundary !== undefined && boundary !== 'stop' && boundary !== 'wrap-axis') {
    return {
      class: 'transition-rejection',
      code: `invalid-${name}-boundary`,
      message: 'The boundary of a grid must be stop or wrap-axis.',
      details: { boundary },
    }
  }
  if (eligible !== undefined && typeof eligible !== 'function') {
    return {
      class: 'transition-rejection',
      code: 'invalid-eligibility-policy',
      message: 'The eligibility policy of a grid must be a function.',
    }
  }
  if (
    (editLeave !== undefined && editLeave !== 'commit' && editLeave !== 'cancel' && editLeave !== 'keep')
    || (editValid !== undefined && typeof editValid !== 'function')
  ) {
    return {
      class: 'transition-rejection',
      code: `invalid-${name}-edit-policy`,
      message: 'An edit is left by commit, cancel or keep, and is judged by a function.',
      details: { editLeave },
    }
  }
  return null
}

/** Makes a state from the values of the owner, who has to give a cursor that is shown. */
export function tryCreateCells<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  input: CellStateInput<ID>,
): Result<State> {
  const current = input.current ?? null
  if (current !== null && !surface.cells.contains(current)) {
    return surface.name === 'grid' || !surface.grid.domain().contains(current)
      ? fail('construction', `${surface.name}-cursor-outside-grid`, 'The cursor must be a cell of the grid.', { current })
      : fail('construction', 'tree-grid-cursor-hidden', 'The cursor must be in a row that is shown.', { current })
  }
  const selection = createSelectionState(surface.grid.domain(), 'single', input)
  if (!selection.ok) return selection
  const editMode = input.editMode ?? 'navigation'
  const refused = checkEditMode(surface.name, editMode, current)
  if (refused !== null) return { ok: false, error: refused }
  return ok(surface.create({ cursor: createCursorState(current), selection: selection.value, editMode }))
}

/**
 * Applies an event of a person. A running edit never ends without a word: exactly one `commit-edit` or `cancel-edit`
 * comes before the commands of the new action, or the edit stays open and the action is refused.
 */
export function applyCellEvent<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  state: State,
  event: CellEvent<ID>,
  policies: CellPolicies<ID>,
): Result<MachineUpdate<State, CellCommand<ID>>> {
  if (typeof event === 'object') return applyDirectEvent(surface, state, event, policies)
  const current = state.cursor.current
  const editing = state.editMode === 'editing' && current !== null
  switch (event) {
    case 'leave': {
      const settled = editing ? leaveEdit(surface.name, current, policies) : null
      // The person is gone already, so an edit that cannot be left simply stays open.
      return settled === null || !settled.ok
        ? createMachineUpdate(state)
        : createMachineUpdate(change(surface, state, { editMode: 'navigation' }), [settled.value])
    }
    case 'commit-edit':
    case 'cancel-edit': {
      if (!editing) {
        return fail('transition-rejection', `${surface.name}-not-editing`, 'Only a running edit can be finished.')
      }
      if (event === 'commit-edit' && policies.editValid?.(current) === false) return invalidEdit(surface.name, current)
      return createMachineUpdate(change(surface, state, { editMode: 'navigation' }), [{ type: event, id: current }])
    }
    case 'select':
    case 'start-edit': {
      if (current === null) {
        return fail('transition-rejection', 'no-cursor', 'Selecting and editing a cell need a cursor.')
      }
      if (policies.eligible?.(current) === false) return unavailable(surface.name, current)
      if (event === 'select') {
        return createMachineUpdate(change(surface, state, {
          selection: selectOne(state.selection, current, surface.grid.domain()),
        }))
      }
      return editing
        ? createMachineUpdate(state)
        : createMachineUpdate(change(surface, state, { editMode: 'editing' }), [{ type: 'begin-edit', id: current }])
    }
  }
  if (editing) return activeEdit(surface.name, current)
  const target = moveTarget(surface, state, event, policies)
  if (!target.ok) return target
  return target.value === null || target.value === current
    ? createMachineUpdate(state)
    : createMachineUpdate(change(surface, state, { current: target.value }), [{ type: 'focus', id: target.value }])
}

/** What a running edit becomes when the person goes elsewhere, or why it cannot be left. */
export function leaveEdit<ID extends StableID>(
  name: 'grid' | 'tree-grid',
  id: ID,
  policies: CellPolicies<ID>,
): Result<CellCommand<ID>> {
  const leave = policies.editLeave ?? 'commit'
  if (leave === 'keep') return activeEdit(name, id)
  if (leave === 'cancel') return ok({ type: 'cancel-edit', id })
  return policies.editValid?.(id) === false ? invalidEdit(name, id) : ok({ type: 'commit-edit', id })
}

/**
 * Takes new values or a new set of cells from the owner.
 *
 * A cursor that is given wins while its cell is shown. A newly chosen cell takes the cursor, because the next visit
 * enters there, unless the control holds the focus. A cursor whose cell is hidden, gone or not usable goes to the
 * nearest cell of its row or of the rows above it, then to the chosen cell and then to the first one, also when the
 * owner gave it: the cells can change before the owner knows of its cursor.
 *
 * An edit whose cell the owner takes away is committed when that is the rule and its text may be saved, and is
 * cancelled otherwise. An owner who ends the edit by its own value knows that, so it gets no command. An edit that is
 * given without a cell to open in is not opened.
 */
export function synchronizeCells<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  state: CellState<ID>,
  input: CellOwnerInput<ID>,
  policies: CellPolicies<ID>,
): Result<MachineUpdate<State, CellCommand<ID>>> {
  const domain = surface.grid.domain()
  const selection = input.selected === undefined
    ? keepSelection(domain, state.selection, 'single')
    : takeSelection(domain, state.selection, input.selected, 'single')
  if (!selection.ok) return selection
  const given = input.current
  const edited = state.editMode === 'editing' ? state.cursor.current : null
  const answered = answer(state, input)
  const wanted = given !== undefined
    ? given
    : answered?.current ?? chosenCell(surface, state, selection.value, input, policies) ?? state.cursor.current
  const current = wanted === null || (surface.cells.contains(wanted) && (wanted === given || policies.eligible?.(wanted) !== false))
    ? wanted
    : restCell(surface, wanted, selection.value.selected, policies.eligible)
  // An edit belongs to its cell, so a cursor that goes elsewhere does not take it along.
  const asked = current !== wanted
    ? 'navigation'
    : input.editMode ?? answered?.editMode ?? (edited === null || edited === current ? state.editMode : 'navigation')
  const editMode = current === null && asked === 'editing' ? 'navigation' : asked
  const refused = checkEditMode(surface.name, editMode, current)
  if (refused !== null) return { ok: false, error: refused }
  const cursor = current === state.cursor.current ? state.cursor : createCursorState(current)
  const unchanged = cursor === state.cursor && editMode === state.editMode && selection.value === state.selection
  const goesOn = current === edited && editMode === 'editing'
  const commands = edited === null || goesOn || answered !== null || input.editMode === 'navigation'
    ? []
    : [endedByOwner(edited, domain, policies)]
  return createMachineUpdate(surface.create({
    cursor,
    selection: selection.value,
    editMode,
    awaited: unchanged ? state.awaited : undefined,
  }), commands)
}

/**
 * Keeps the parts that the owner holds and takes the others from the proposal. The cursor and the edit belong together:
 * when the owner holds one of them, a move that changes both waits for the owner, so an edit never opens in a cell that
 * the owner did not accept.
 */
export function reconcileCells<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  previous: State,
  proposed: State,
  controlled: CellControlledParts,
): State {
  const selection = controlled.selected === true ? previous.selection : proposed.selection
  const target = reconcileTarget(previous, proposed, controlled)
  const kept = target.cursor.current === null || surface.cells.contains(target.cursor.current)
    ? target
    // The owner holds a cursor that the accepted rows hide, so the control goes where the event put it.
    : { cursor: shownCursor(surface, proposed, target.cursor), editMode: 'navigation' as const }
  return surface.create({ ...kept, selection })
}

/** Where a cursor goes whose cell is hidden, gone or not usable. */
export function restCell<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  current: ID,
  selected: readonly ID[],
  eligible: ((id: ID) => boolean) | undefined,
): ID | null {
  const position = surface.grid.positionOf(current)
  if (position !== null) {
    for (const row of surface.standIns(position.row)) {
      const id = nearestInRow(surface.grid, row, position.column, eligible)
      if (id !== null) return id
    }
  }
  const chosen = firstUsable(surface.cells, selected, eligible)
  if (chosen !== null) return chosen
  const first = findEligibleFromEdge(surface.cells, 1, eligible === undefined ? {} : { eligible })
  return first.ok ? first.value : null
}

function applyDirectEvent<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  state: State,
  event: Extract<CellEvent<ID>, object>,
  policies: CellPolicies<ID>,
): Result<MachineUpdate<State, CellCommand<ID>>> {
  const { id, type } = event
  if (!surface.cells.contains(id) || policies.eligible?.(id) === false) return unavailable(surface.name, id)
  const selection = type === 'select' ? selectOne(state.selection, id, surface.grid.domain()) : state.selection
  const edited = state.editMode === 'editing' ? state.cursor.current : null
  if (edited === id) return createMachineUpdate(change(surface, state, { selection }))
  const left = edited === null ? null : leaveEdit(surface.name, edited, policies)
  if (left !== null && !left.ok) return left
  const commands: CellCommand<ID>[] = left === null ? [] : [left.value]
  commands.push({ type: 'focus', id })
  if (type === 'start-edit') commands.push({ type: 'begin-edit', id })
  return createMachineUpdate(
    change(surface, state, { current: id, selection, editMode: type === 'start-edit' ? 'editing' : 'navigation' }),
    commands,
  )
}

function moveTarget<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  state: State,
  event: GridDirection | CellEdgeEvent,
  policies: CellPolicies<ID>,
): Result<ID | null> {
  const { cells, grid } = surface
  const { boundary, eligible, maxScan } = policies
  const scan: ScanOptions<ID> = {
    ...(eligible === undefined ? {} : { eligible }),
    ...(maxScan === undefined ? {} : { maxScan }),
  }
  const current = state.cursor.current
  const position = current === null ? null : grid.positionOf(current)
  if (isCellEdgeEvent(event)) {
    const row = position !== null && (event === 'row-start' || event === 'row-end') ? grid.row(position.row) : null
    return asTransitionRejection(findEligibleFromEdge(row ?? cells, event === 'row-start' || event === 'first' ? 1 : -1, scan))
  }
  const place = position === null ? null : surface.placeOf(position.row)
  if (position === null || place === null) {
    const chosen = firstUsable(cells, state.selection.selected, eligible)
    return chosen === null
      ? asTransitionRejection(findEligibleFromEdge(cells, event === 'right' || event === 'down' ? 1 : -1, scan))
      : ok(chosen)
  }
  const cellAt = (at: number, column: number): ID | null => grid.cellAt(surface.rowAt(at), column)
  const movement = scanGridAxis(surface.rowCount, grid.columnCount, { row: place, column: position.column }, event, {
    ...(boundary === undefined ? {} : { boundary }),
    ...(maxScan === undefined ? {} : { maxScan }),
    accepts: (at, column) => {
      const id = cellAt(at, column)
      return id !== null && eligible?.(id) !== false
    },
  })
  if (movement.kind === 'rejected') return rejectTransition(movement.error)
  return ok(movement.kind === 'found' ? cellAt(movement.position.row, movement.position.column) : null)
}

/** The nearest cell that can be used, first in the later columns and then in the earlier ones. */
function nearestInRow<ID extends StableID>(
  grid: Grid<ID>,
  row: number,
  column: number,
  eligible: ((id: ID) => boolean) | undefined,
): ID | null {
  for (let next = column; next < grid.columnCount; next += 1) {
    const id = grid.cellAt(row, next)
    if (id !== null && eligible?.(id) !== false) return id
  }
  for (let next = column - 1; next >= 0; next -= 1) {
    const id = grid.cellAt(row, next)
    if (id !== null && eligible?.(id) !== false) return id
  }
  return null
}

/** What the owner agreed to, when all the values that it holds answer a move that waited for them. */
function answer<ID extends StableID>(state: CellState<ID>, input: CellOwnerInput<ID>): CellTarget<ID> | null {
  const { awaited } = state, { current, editMode } = input
  if (awaited === undefined || (current === undefined && editMode === undefined)) return null
  return (current === undefined || current === awaited.current) && (editMode === undefined || editMode === awaited.editMode)
    ? awaited
    : null
}

function chosenCell<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  state: CellState<ID>,
  selection: SelectionState<ID>,
  input: CellOwnerInput<ID>,
  policies: CellPolicies<ID>,
): ID | null {
  const chosen = selection.selected[0]
  return input.selected === undefined || input.focused === true || state.editMode === 'editing'
    || chosen === undefined || chosen === state.selection.selected[0]
    ? null
    : firstUsable(surface.cells, [chosen], policies.eligible)
}

function endedByOwner<ID extends StableID>(id: ID, domain: Sequence<ID>, policies: CellPolicies<ID>): CellCommand<ID> {
  if (!domain.contains(id)) return { type: 'cancel-edit', id, reason: 'cell-removed' }
  // `keep` never saves without the person, so an edit that cannot be kept is dropped.
  return (policies.editLeave ?? 'commit') === 'commit' && policies.editValid?.(id) !== false
    ? { type: 'commit-edit', id }
    : { type: 'cancel-edit', id }
}

function reconcileTarget<ID extends StableID>(
  previous: CellState<ID>,
  proposed: CellState<ID>,
  controlled: CellControlledParts,
): Pick<CellParts<ID>, 'cursor' | 'editMode' | 'awaited'> {
  const holdsCursor = controlled.current === true, holdsMode = controlled.editMode === true
  const { cursor, editMode } = proposed
  const moves = cursor.current !== null && cursor.current !== previous.cursor.current
  if (holdsCursor && holdsMode) {
    return {
      cursor: previous.cursor,
      editMode: previous.editMode,
      // The end of the old edit has been told already, so the answer of the owner must not tell it again.
      ...(moves && previous.editMode === 'editing' ? { awaited: { current: cursor.current, editMode } } : {}),
    }
  }
  if (holdsCursor) {
    if (!moves) return { cursor: previous.cursor, editMode }
    return {
      cursor: previous.cursor,
      editMode: 'navigation',
      ...(editMode === 'editing' ? { awaited: { current: cursor.current, editMode } } : {}),
    }
  }
  if (holdsMode && editMode !== previous.editMode) {
    return editMode === 'navigation' && moves
      ? { cursor: previous.cursor, editMode: 'editing', awaited: { current: cursor.current, editMode } }
      : { cursor, editMode: previous.editMode }
  }
  return { cursor, editMode }
}

function shownCursor<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  proposed: State,
  held: CursorState<ID>,
): CursorState<ID> {
  const next = proposed.cursor.current
  return next === null || surface.cells.contains(next)
    ? proposed.cursor
    : createCursorState(restCell(surface, held.current ?? next, proposed.selection.selected, undefined))
}

/** The state with some parts replaced, or the state itself when they are the same. */
function change<ID extends StableID, State extends CellState<ID>>(
  surface: CellSurface<ID, State>,
  state: State,
  parts: { readonly current?: ID; readonly selection?: SelectionState<ID>; readonly editMode?: CellEditMode },
): State {
  const { current = state.cursor.current, selection = state.selection, editMode = state.editMode } = parts
  return surface.create({
    cursor: current === state.cursor.current ? state.cursor : createCursorState(current),
    selection,
    editMode,
  })
}

function checkEditMode<ID extends StableID>(
  name: 'grid' | 'tree-grid',
  editMode: CellEditMode,
  current: ID | null,
): SectileError | null {
  if (editMode !== 'navigation' && editMode !== 'editing') {
    return {
      class: 'construction',
      code: `invalid-${name}-edit-mode`,
      message: 'The edit mode of a grid must be navigation or editing.',
      details: { editMode },
    }
  }
  return editMode === 'editing' && current === null
    ? { class: 'construction', code: `${name}-edit-without-cursor`, message: 'An edit needs a current cell.' }
    : null
}

function unavailable<ID extends StableID>(name: 'grid' | 'tree-grid', id: ID): Result<never> {
  return fail('transition-rejection', `${name}-target-unavailable`, 'The cell is not shown or cannot be used.', { id })
}

function activeEdit<ID extends StableID>(name: 'grid' | 'tree-grid', id: ID): Result<never> {
  return fail('transition-rejection', `${name}-edit-active`, 'A running edit has to be finished first.', { id })
}

function invalidEdit<ID extends StableID>(name: 'grid' | 'tree-grid', id: ID): Result<never> {
  return fail('transition-rejection', `${name}-edit-invalid`, 'An edit that may not be saved has to be corrected or cancelled first.', { id })
}
