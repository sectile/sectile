import { unwrap } from '../../result.js'
import type { InteractionIntent, Result, StableID } from '../../shared.js'
import type { Grid } from '../../structures/grid.js'
import { bindCanonicalState, fail, hasCanonicalState, ok } from '../kernel/foundation.js'
import type { MachineUpdate } from '../kernel/machine.js'
import {
  applyCellEvent,
  cellIntent,
  checkCellPolicies,
  hasCellParts,
  isCellEvent,
  reconcileCells,
  synchronizeCells,
  tryCreateCells,
  type CellCommand as GridCommand,
  type CellControlledParts,
  type CellEvent as GridEvent,
  type CellOwnerInput,
  type CellPolicies as GridPolicies,
  type CellState as GridState,
  type CellStateInput as GridStateInput,
  type CellSurface,
} from '../state/cell.state.js'

// The types themselves and not types that equal them, so a declaration of another package can name them.
export type { GridCommand, GridEvent, GridPolicies, GridState, GridStateInput }
export type { CellEdgeEvent as GridEdgeEvent, CellEditLeave as GridEditLeave, CellEditMode as GridEditMode } from '../state/cell.state.js'
export type GridUpdate<ID extends StableID = StableID> = MachineUpdate<GridState<ID>, GridCommand<ID>>

export function createGridState<ID extends StableID>(grid: Grid<ID>, input: GridStateInput<ID> = {}): GridState<ID> {
  return unwrap(tryCreateGridState(grid, input))
}

export function tryCreateGridState<ID extends StableID>(
  grid: Grid<ID>,
  input: GridStateInput<ID> = {},
): Result<GridState<ID>> {
  return tryCreateCells(gridSurface(grid), input)
}

export function applyGridEvent<ID extends StableID>(
  grid: Grid<ID>,
  state: GridState<ID>,
  event: GridEvent<ID>,
  policies: GridPolicies<ID> = {},
): Result<GridUpdate<ID>> {
  if (!isCellEvent<ID>(event)) {
    return fail('transition-rejection', 'invalid-grid-event', 'Grid event is not part of the accepted event vocabulary.', { event })
  }
  const refused = checkCellPolicies('grid', policies)
  if (refused !== null) return { ok: false, error: refused }
  const accepted = acceptGridState(grid, state)
  return accepted.ok ? applyCellEvent(gridSurface(grid, [accepted.value]), accepted.value, event, policies) : accepted
}

/** Whether an event moves in the grid, changes something, or gets out of an edit. */
export function gridIntent<ID extends StableID>(event: GridEvent<ID>): InteractionIntent {
  return cellIntent(event)
}

/** Takes new values or a new grid from the owner. */
export function synchronizeGridState<ID extends StableID>(
  grid: Grid<ID>,
  state: GridState<ID>,
  input: CellOwnerInput<ID> = {},
  policies: GridPolicies<ID> = {},
): Result<GridUpdate<ID>> {
  return synchronizeCells(gridSurface(grid, [state]), state, input, policies)
}

/** Keeps the parts that the owner holds and takes the others from the proposal. */
export function reconcileGridState<ID extends StableID>(
  grid: Grid<ID>,
  previous: GridState<ID>,
  proposed: GridState<ID>,
  controlled: CellControlledParts,
): GridState<ID> {
  return reconcileCells(gridSurface(grid, [proposed, previous]), previous, proposed, controlled)
}

function acceptGridState<ID extends StableID>(grid: Grid<ID>, state: GridState<ID>): Result<GridState<ID>> {
  if (hasCanonicalState(grid, state)) return ok(state)
  const created = tryCreateGridState(grid, {
    current: state.cursor.current,
    selected: state.selection.selected,
    anchor: state.selection.anchor,
    editMode: state.editMode,
  })
  return created.ok ? created : { ok: false, error: { ...created.error, class: 'transition-rejection' } }
}

function gridSurface<ID extends StableID>(
  grid: Grid<ID>,
  known: readonly GridState<ID>[] = [],
): CellSurface<ID, GridState<ID>> {
  return {
    name: 'grid',
    grid,
    cells: grid.domain(),
    rowCount: grid.rowCount,
    rowAt: (place) => place,
    placeOf: (row) => row,
    standIns: (row) => [row],
    create: (parts) => {
      const same = known.find((state) => hasCellParts(state, parts) && hasCanonicalState(grid, state))
      if (same !== undefined) return same
      const { cursor, selection, editMode, awaited } = parts
      return bindCanonicalState(grid, Object.freeze({
        cursor, selection, editMode, ...(awaited === undefined ? {} : { awaited: Object.freeze(awaited) }),
      }))
    },
  }
}
