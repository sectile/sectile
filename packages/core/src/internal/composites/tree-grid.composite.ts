import { unwrap } from '../../result.js'
import type { InteractionIntent, Result, StableID } from '../../shared.js'
import type { Grid } from '../../structures/grid.js'
import type { Sequence } from '../../structures/sequence.js'
import type { Tree } from '../../structures/tree.js'
import { bindCanonicalState, fail, freezeArray, hasCanonicalState, isStableID, memoizeWeakPair, ok } from '../kernel/foundation.js'
import { IndexedSequence } from '../kernel/indexed-sequence.js'
import { createMachineUpdate } from '../kernel/machine.js'
import {
  applyCellEvent,
  cellIntent,
  checkCellPolicies,
  hasCellParts,
  isCellEvent,
  leaveEdit,
  reconcileCells,
  restCell,
  synchronizeCells,
  tryCreateCells,
  type CellCommand as TreeGridCommand,
  type CellControlledParts,
  type CellEvent,
  type CellOwnerInput,
  type CellPolicies as TreeGridPolicies,
  type CellState,
  type CellStateInput,
  type CellSurface,
} from '../state/cell.state.js'
import { createCursorState } from '../state/cursor.state.js'
import {
  createExpansionState,
  reconcileExpansion,
  setExpansionOpen,
  type ExpansionState,
} from '../state/expansion.state.js'

// The types themselves and not types that equal them, so a declaration of another package can name them.
export type { TreeGridCommand, TreeGridPolicies }
export type { CellEditLeave as TreeGridEditLeave, CellEditMode as TreeGridEditMode } from '../state/cell.state.js'

export type TreeGridEvent<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> =
  | CellEvent<CellID>
  | 'expand'
  | 'collapse'
  /** Opens or closes any branch of the tree, also one inside a branch that is closed. */
  | { readonly type: 'set-expanded'; readonly id: RowID; readonly open: boolean }

/** The rows of a tree grid stand in the order of the tree: a parent before its children. */
export interface TreeGridModel<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> {
  readonly tree: Tree<RowID>
  readonly grid: Grid<CellID>
  readonly rowIDs: readonly RowID[]
  rowIndexOf(id: RowID): number | null
  rowOfCell(id: CellID): RowID | null
}

export interface TreeGridState<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> extends CellState<CellID> {
  readonly expansion: ExpansionState<RowID>
}

export interface TreeGridStateInput<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> extends CellStateInput<CellID> {
  readonly expanded?: Iterable<RowID>
}

/** What the owner of a tree grid gives. A part that is left out follows the rule of the control. */
export interface TreeGridOwnerInput<RowID extends StableID, CellID extends StableID> extends CellOwnerInput<CellID> {
  readonly expanded?: Iterable<RowID>
}

/** The parts that the owner holds, so a proposal cannot change them. */
export interface TreeGridControlledParts extends CellControlledParts {
  readonly expanded?: boolean
}

export interface TreeGridUpdate<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> {
  readonly state: TreeGridState<RowID, CellID>
  readonly commands: readonly TreeGridCommand<CellID>[]
}

const visibleCellViews = new WeakMap<object, WeakMap<object, Sequence<StableID>>>()
const visibleRowSequences = new WeakMap<object, WeakMap<object, Sequence<StableID>>>()

class IndexedTreeGridModel<RowID extends StableID, CellID extends StableID>
  implements TreeGridModel<RowID, CellID> {
  public readonly tree: Tree<RowID>
  public readonly grid: Grid<CellID>
  public readonly rowIDs: readonly RowID[]
  readonly #rowIndices: ReadonlyMap<RowID, number>

  public constructor(
    tree: Tree<RowID>,
    grid: Grid<CellID>,
    rowIDs: readonly RowID[],
    rowIndices: ReadonlyMap<RowID, number>,
  ) {
    this.tree = tree
    this.grid = grid
    this.rowIDs = freezeArray(rowIDs)
    this.#rowIndices = rowIndices
    Object.freeze(this)
  }

  public rowIndexOf(id: RowID): number | null {
    return this.#rowIndices.get(id) ?? null
  }

  public rowOfCell(id: CellID): RowID | null {
    const position = this.grid.positionOf(id)
    return position === null ? null : (this.rowIDs[position.row] ?? null)
  }
}

export function createTreeGridModel<RowID extends StableID, CellID extends StableID>(
  tree: Tree<RowID>,
  grid: Grid<CellID>,
  rowIDs: readonly RowID[],
): TreeGridModel<RowID, CellID> {
  return unwrap(tryCreateTreeGridModel(tree, grid, rowIDs))
}

/** Joins a tree and a grid whose rows are named by `rowIDs`, which have to follow the order of the tree. */
export function tryCreateTreeGridModel<RowID extends StableID, CellID extends StableID>(
  tree: Tree<RowID>,
  grid: Grid<CellID>,
  rowIDs: readonly RowID[],
): Result<TreeGridModel<RowID, CellID>> {
  if (rowIDs.length !== grid.rowCount || rowIDs.length !== tree.size) {
    return fail(
      'construction',
      'tree-grid-row-count-mismatch',
      'Tree-grid must map every tree row to exactly one grid row.',
      { mappedRows: rowIDs.length, gridRows: grid.rowCount, treeRows: tree.size },
    )
  }
  const rowIndices = new Map<RowID, number>()
  for (let index = 0; index < rowIDs.length; index += 1) {
    const id = rowIDs[index]
    if (id === undefined || !tree.has(id)) {
      return fail(
        'construction',
        'tree-grid-row-outside-tree',
        'Every mapped tree-grid row must exist in the tree.',
        { index, id },
      )
    }
    if (rowIndices.has(id)) {
      return fail(
        'construction',
        'duplicate-tree-grid-row',
        'Each tree row must map to one grid row.',
        { index, id },
      )
    }
    rowIndices.set(id, index)
  }
  // One order for reading and for moving: a row that stands before its parent would be both above and below it.
  const order = tree.preorder()
  for (let index = 0; index < rowIDs.length; index += 1) {
    if (rowIDs[index] === order.at(index)) continue
    return fail(
      'construction',
      'tree-grid-row-order-mismatch',
      'Tree-grid rows must stand in the order of the tree, a parent before its children.',
      { index, id: rowIDs[index], expected: order.at(index) },
    )
  }
  return ok(new IndexedTreeGridModel(tree, grid, rowIDs, rowIndices))
}

export function createTreeGridState<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  input: TreeGridStateInput<RowID, CellID> = {},
): TreeGridState<RowID, CellID> {
  return unwrap(tryCreateTreeGridState(model, input))
}

export function tryCreateTreeGridState<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  input: TreeGridStateInput<RowID, CellID> = {},
): Result<TreeGridState<RowID, CellID>> {
  return tryCreateCells(treeGridSurface(model, createExpansionState(model.tree, input.expanded ?? [])), input)
}

/** The rows that are shown now, in the order of the tree. */
export function visibleTreeGridRows<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  state: Pick<TreeGridState<RowID, CellID>, 'expansion'>,
): Sequence<RowID> {
  return memoizeWeakPair(visibleRowSequences, model, state.expansion, createVisibleRows) as Sequence<RowID>
}

/** Whether an event moves in the tree grid, opens a branch, changes something, or gets out of an edit. */
export function treeGridIntent<RowID extends StableID, CellID extends StableID>(
  event: TreeGridEvent<RowID, CellID>,
): InteractionIntent {
  return isExpansionEvent(event) ? 'navigate' : cellIntent(event)
}

export function applyTreeGridEvent<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  given: TreeGridState<RowID, CellID>,
  event: TreeGridEvent<RowID, CellID>,
  policies: TreeGridPolicies<CellID> = {},
): Result<TreeGridUpdate<RowID, CellID>> {
  if (!isTreeGridEvent<RowID, CellID>(event)) {
    return fail(
      'transition-rejection',
      'invalid-tree-grid-event',
      'Tree-grid event is not part of the accepted event vocabulary.',
      { event },
    )
  }
  const refused = checkCellPolicies('tree-grid', policies)
  if (refused !== null) return { ok: false, error: refused }
  const adopted = adoptTreeGridState(model, given)
  if (!adopted.ok) return adopted
  const state = adopted.value
  if (!isExpansionEvent(event)) return applyCellEvent(treeGridSurface(model, state.expansion, [state]), state, event, policies)
  if (typeof event === 'object') {
    return model.tree.has(event.id)
      ? setExpanded(model, state, event, policies)
      : fail(
          'transition-rejection',
          'tree-grid-row-outside-tree',
          'Direct tree-grid expansion requires a row in the tree.',
          { id: event.id },
        )
  }
  const row = state.cursor.current === null ? null : model.rowOfCell(state.cursor.current)
  return row === null
    ? createMachineUpdate(state)
    : setExpanded(model, state, { id: row, open: event === 'expand' }, policies)
}

/**
 * Takes new values or a new set of rows from the owner. A cursor in a branch that is closed now goes to the row above
 * it, in the same column where that cell can be used.
 */
export function synchronizeTreeGridState<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  state: TreeGridState<RowID, CellID>,
  input: TreeGridOwnerInput<RowID, CellID> = {},
  policies: TreeGridPolicies<CellID> = {},
): Result<TreeGridUpdate<RowID, CellID>> {
  const expansion = input.expanded === undefined && hasCanonicalState(model, state)
    ? state.expansion
    : reconcileExpansion(state.expansion, model.tree, input.expanded)
  return synchronizeCells(treeGridSurface(model, expansion, [state]), state, input, policies)
}

/** Keeps the parts that the owner holds and takes the others from the proposal. */
export function reconcileTreeGridState<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  previous: TreeGridState<RowID, CellID>,
  proposed: TreeGridState<RowID, CellID>,
  controlled: TreeGridControlledParts,
): TreeGridState<RowID, CellID> {
  const { expansion } = controlled.expanded === true ? previous : proposed
  return reconcileCells(treeGridSurface(model, expansion, [proposed, previous]), previous, proposed, controlled)
}

/**
 * Opens or closes a row. The cursor and a running edit stay while their cell is shown. A row that would hide the cell
 * of an edit ends it first, and is refused when the edit cannot be left.
 */
function setExpanded<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  state: TreeGridState<RowID, CellID>,
  event: { readonly id: RowID; readonly open: boolean },
  policies: TreeGridPolicies<CellID>,
): Result<TreeGridUpdate<RowID, CellID>> {
  const expansion = setExpansionOpen(state.expansion, event.id, event.open, model.tree)
  if (expansion === state.expansion) return createMachineUpdate(state)
  const surface = treeGridSurface(model, expansion, [state])
  const { cursor, selection, editMode } = state, current = cursor.current
  if (current !== null && surface.cells.contains(current)) {
    return createMachineUpdate(surface.create({ cursor, selection, editMode }))
  }
  if (current === null) {
    const id = firstCell(model, surface, event.id, policies.eligible)
    return createMachineUpdate(surface.create({ cursor: id === null ? cursor : createCursorState(id), selection, editMode }))
  }
  const left = editMode === 'editing' ? leaveEdit('tree-grid', current, policies) : null
  if (left !== null && !left.ok) return left
  const target = restCell(surface, current, selection.selected, policies.eligible)
  const commands: TreeGridCommand<CellID>[] = left === null ? [] : [left.value]
  if (target !== null) commands.push({ type: 'focus', id: target })
  return createMachineUpdate(
    surface.create({ cursor: createCursorState(target), selection, editMode: 'navigation' }),
    commands,
  )
}

/** Where the cursor of a tree grid without one starts: the first cell of the row that was used. */
function firstCell<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  surface: CellSurface<CellID, TreeGridState<RowID, CellID>>,
  row: RowID,
  eligible: ((id: CellID) => boolean) | undefined,
): CellID | null {
  const index = model.rowIndexOf(row)
  if (index === null || surface.placeOf(index) === null) return null
  return model.grid.row(index)?.ids.find((id) => eligible?.(id) !== false) ?? null
}

/** Passes a state of this model, and makes one from the plain values of any other object. */
function adoptTreeGridState<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  state: TreeGridState<RowID, CellID>,
): Result<TreeGridState<RowID, CellID>> {
  if (hasCanonicalState(model, state)) return ok(state)
  const created = tryCreateTreeGridState(model, {
    expanded: state.expansion.ids,
    current: state.cursor.current,
    selected: state.selection.selected,
    anchor: state.selection.anchor,
    editMode: state.editMode,
  })
  return created.ok ? created : { ok: false, error: { ...created.error, class: 'transition-rejection' } }
}

function treeGridSurface<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  expansion: ExpansionState<RowID>,
  known: readonly TreeGridState<RowID, CellID>[] = [],
): CellSurface<CellID, TreeGridState<RowID, CellID>> {
  const rows = visibleTreeGridRows(model, { expansion })
  const placeOf = (row: number): number | null => rows.indexOf(model.rowIDs[row]!)
  return {
    name: 'tree-grid',
    grid: model.grid,
    cells: memoizeWeakPair(visibleCellViews, model, expansion, createVisibleCells) as Sequence<CellID>,
    rowCount: rows.size,
    rowAt: (place) => model.rowIndexOf(rows.at(place)!)!,
    placeOf,
    standIns: (row) => {
      const id = model.rowIDs[row]!
      return [id, ...model.tree.ancestorsOf(id) ?? []].flatMap((candidate) => rows.contains(candidate) ? [model.rowIndexOf(candidate)!] : [])
    },
    create: (parts) => {
      const same = known.find((state) => state.expansion === expansion && hasCellParts(state, parts) && hasCanonicalState(model, state))
      if (same !== undefined) return same
      const { cursor, selection, editMode, awaited } = parts
      return bindCanonicalState(model, Object.freeze({
        expansion, cursor, selection, editMode, ...(awaited === undefined ? {} : { awaited: Object.freeze(awaited) }),
      }))
    },
  }
}

function createVisibleRows(owner: object, expansion: object): Sequence<StableID> {
  return (owner as TreeGridModel<StableID, StableID>).tree.visible(expansion as ExpansionState<StableID>)
}

function createVisibleCells(owner: object, expansion: object): Sequence<StableID> {
  const model = owner as TreeGridModel<StableID, StableID>
  const rows = memoizeWeakPair(visibleRowSequences, model, expansion, createVisibleRows)
  const ids: StableID[] = []
  for (const row of rows.ids) for (const cell of model.grid.row(model.rowIndexOf(row)!)!.ids) ids.push(cell)
  const domain = model.grid.domain()
  return new IndexedSequence(
    Object.freeze(ids), domain.maxItems, domain.maxIDCodeUnits,
  ) as Sequence<StableID>
}

function isExpansionEvent<RowID extends StableID, CellID extends StableID>(
  event: TreeGridEvent<RowID, CellID>,
): event is 'expand' | 'collapse' | { readonly type: 'set-expanded'; readonly id: RowID; readonly open: boolean } {
  return event === 'expand' || event === 'collapse' || (typeof event === 'object' && event.type === 'set-expanded')
}

function isTreeGridEvent<RowID extends StableID, CellID extends StableID>(
  value: unknown,
): value is TreeGridEvent<RowID, CellID> {
  if (value === 'expand' || value === 'collapse' || isCellEvent<CellID>(value)) return true
  return typeof value === 'object' && value !== null && 'type' in value && value.type === 'set-expanded'
    && 'id' in value && isStableID(value.id) && 'open' in value && typeof value.open === 'boolean'
}
