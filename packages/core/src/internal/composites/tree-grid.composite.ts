import { unwrap } from '../../result.js'
import type {
  AxisBoundaryPolicy,
  GridDirection,
  Result,
  SectileError,
  StableID,
} from '../../shared.js'
import type { Grid } from '../../structures/grid.js'
import type { Sequence } from '../../structures/sequence.js'
import type { Tree } from '../../structures/tree.js'
import { bindCanonicalState, fail, freezeArray, hasCanonicalState, isStableID, memoizeWeakPair, ok } from '../kernel/foundation.js'
import { findEligibleFromEdge, IndexedSequence } from '../kernel/indexed-sequence.js'
import { createMachineUpdate } from '../kernel/machine.js'
import { findGridEdge, isGridEdgeEvent, type GridEdgeEvent } from './grid-control.composite.js'
import { createCursorState, type CursorState } from '../state/cursor.state.js'
import {
  createExpansionState,
  setExpansionOpen,
  type ExpansionState,
} from '../state/expansion.state.js'
import {
  createSelectionState,
  selectOne,
  type SelectionSnapshotInput,
  type SelectionState,
} from '../state/selection.state.js'

export type TreeGridEditMode = 'navigation' | 'editing'

export type TreeGridEvent<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> =
  | GridDirection
  | GridEdgeEvent
  | 'expand'
  | 'collapse'
  | 'select'
  | 'start-edit'
  | 'commit-edit'
  | 'cancel-edit'
  | { readonly type: 'focus'; readonly id: CellID }
  | { readonly type: 'select'; readonly id: CellID }
  | { readonly type: 'start-edit'; readonly id: CellID }
  | { readonly type: 'set-expanded'; readonly id: RowID; readonly open: boolean }

export type TreeGridCommand<CellID extends StableID = StableID> =
  | { readonly type: 'focus'; readonly id: CellID }
  | { readonly type: 'begin-edit'; readonly id: CellID }
  | { readonly type: 'commit-edit'; readonly id: CellID }
  | { readonly type: 'cancel-edit'; readonly id: CellID }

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
> {
  readonly expansion: ExpansionState<RowID>
  readonly cursor: CursorState<CellID>
  readonly selection: SelectionState<CellID>
  readonly editMode: TreeGridEditMode
}

export interface TreeGridStateInput<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> extends SelectionSnapshotInput<CellID> {
  readonly expanded?: Iterable<RowID>
  readonly current?: CellID | null
  readonly editMode?: TreeGridEditMode
}

export interface TreeGridPolicies<CellID extends StableID = StableID> {
  readonly eligible?: (id: CellID) => boolean
  readonly boundary?: AxisBoundaryPolicy
  readonly maxScan?: number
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
const visibleRowViews = new WeakMap<object, WeakMap<object, ReadonlySet<StableID>>>()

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
  const expansion = createExpansionState(model.tree, input.expanded ?? [])
  const visible = visibleCells(model, expansion)
  const current = input.current ?? null
  if (current !== null && !visible.contains(current)) {
    return fail(
      'construction',
      'tree-grid-cursor-hidden',
      'Tree-grid cursor must belong to a visible row.',
      { current },
    )
  }
  const selection = createSelectionState(allCells(model), 'single', input)
  if (!selection.ok) return selection
  const editMode = input.editMode ?? 'navigation'
  if (!isTreeGridEditMode(editMode)) {
    return fail(
      'construction',
      'invalid-tree-grid-edit-mode',
      'Tree-grid edit mode must be navigation or editing.',
      { editMode },
    )
  }
  if (editMode === 'editing' && current === null) {
    return fail(
      'construction',
      'tree-grid-edit-without-cursor',
      'Tree-grid editing requires a current cell.',
    )
  }
  return ok(treeGridState(model,
    expansion,
    createCursorState(current),
    selection.value,
    editMode,
  ))
}

export function applyTreeGridEvent<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  state: TreeGridState<RowID, CellID>,
  event: TreeGridEvent<RowID, CellID>,
  policies: TreeGridPolicies<CellID> = {},
): Result<TreeGridUpdate<RowID, CellID>> {
  const canonical = hasCanonicalState(model, state)
  const expansion = canonical ? state.expansion : createExpansionState(model.tree, state.expansion.ids)
  const visible = visibleCells(model, expansion)
  const domain = allCells(model)
  const stateError = canonical ? null : validateTreeGridState(visible, domain, state)
  if (stateError !== null) return { ok: false, error: stateError }
  if (!isTreeGridEvent(event)) {
    return fail(
      'transition-rejection',
      'invalid-tree-grid-event',
      'Tree-grid event is not part of the accepted event vocabulary.',
      { event },
    )
  }
  const boundary = policies.boundary ?? 'stop'
  if (boundary !== 'stop' && boundary !== 'wrap-axis') {
    return fail(
      'transition-rejection',
      'invalid-tree-grid-boundary',
      'Tree-grid boundary must be stop or wrap-axis.',
      { boundary },
    )
  }
  if (policies.eligible !== undefined && typeof policies.eligible !== 'function') {
    return fail(
      'transition-rejection',
      'invalid-eligibility-policy',
      'Tree-grid eligibility policy must be a function.',
    )
  }

  const normalized = sameExpansion(expansion, state.expansion)
    ? state
    : treeGridState(model, expansion, state.cursor, state.selection, state.editMode)
  const current = state.cursor.current

  if (typeof event === 'object') {
    if (event.type === 'set-expanded') {
      if (!model.tree.has(event.id)) {
        return fail(
          'transition-rejection',
          'tree-grid-row-outside-tree',
          'Direct tree-grid expansion requires a row in the tree.',
          { id: event.id },
        )
      }
      const nextExpansion = setExpansionOpen(expansion, event.id, event.open, model.tree)
      const nextVisible = visibleCells(model, nextExpansion)
      const rowIndex = model.rowIndexOf(event.id)
      const target = current === null || nextVisible.contains(current)
        ? current
        : (rowIndex === null ? null : model.grid.row(rowIndex)?.at(0) ?? null)
      return createMachineUpdate(
        treeGridState(model, nextExpansion, createCursorState(target), state.selection, 'navigation'),
        target === null || target === current ? [] : [{ type: 'focus', id: target }],
      )
    }
    if (!visible.contains(event.id) || policies.eligible?.(event.id) === false) {
      return fail(
        'transition-rejection',
        'tree-grid-target-unavailable',
        'Direct tree-grid cell events require an eligible visible cell.',
        { id: event.id },
      )
    }
    const cursor = createCursorState(event.id)
    if (event.type === 'focus') {
      return createMachineUpdate(
        treeGridState(model, expansion, cursor, state.selection, 'navigation'),
        [{ type: 'focus', id: event.id }],
      )
    }
    const selection = selectOne(state.selection, event.id, domain)
    if (event.type === 'select') {
      return createMachineUpdate(
        treeGridState(model, expansion, cursor, selection, 'navigation'),
        [{ type: 'focus', id: event.id }],
      )
    }
    return createMachineUpdate(
      treeGridState(model, expansion, cursor, selection, 'editing'),
      [{ type: 'focus', id: event.id }, { type: 'begin-edit', id: event.id }],
    )
  }

  if (event === 'commit-edit' || event === 'cancel-edit') {
    if (state.editMode !== 'editing' || current === null) {
      return fail(
        'transition-rejection',
        'tree-grid-not-editing',
        'Tree-grid can only finish an active edit.',
      )
    }
    return createMachineUpdate(
      treeGridState(model, expansion, state.cursor, state.selection, 'navigation'),
      [{ type: event, id: current }],
    )
  }
  if (state.editMode === 'editing') {
    if (event === 'start-edit') return createMachineUpdate(normalized)
    return fail(
      'transition-rejection',
      'tree-grid-edit-active',
      'Tree-grid navigation is suspended while a cell edit is active.',
      { event },
    )
  }
  if (event === 'start-edit') {
    if (current === null) {
      return fail('transition-rejection', 'no-cursor', 'Tree-grid editing requires a cursor.')
    }
    return createMachineUpdate(
      treeGridState(model, expansion, state.cursor, state.selection, 'editing'),
      [{ type: 'begin-edit', id: current }],
    )
  }
  if (event === 'select') {
    if (current === null) {
      return fail('transition-rejection', 'no-cursor', 'Tree-grid selection requires a cursor.')
    }
    const selection = selectOne(state.selection, current, domain)
    return createMachineUpdate(
      selection === state.selection
        ? normalized
        : treeGridState(model, expansion, state.cursor, selection, 'navigation'),
    )
  }
  if (event === 'expand' || event === 'collapse') {
    if (current === null) return createMachineUpdate(normalized)
    const row = model.rowOfCell(current)
    if (row === null) return createMachineUpdate(normalized)
    const nextExpansion = setExpansionOpen(
      expansion,
      row,
      event === 'expand',
      model.tree,
    )
    return createMachineUpdate(
      nextExpansion === expansion
        ? normalized
        : treeGridState(model, nextExpansion, state.cursor, state.selection, 'navigation'),
    )
  }

  const eligible = policies.eligible ?? (() => true)
  let target: CellID | null
  if (isGridEdgeEvent(event)) {
    const edge = findGridEdge(model.grid, visible, {
      event,
      current,
      scan: { eligible, ...(policies.maxScan === undefined ? {} : { maxScan: policies.maxScan }) },
    })
    if (!edge.ok) return edge
    target = edge.value === current ? null : edge.value
  } else if (current === null) {
    const initial = findEligibleFromEdge(
      visible,
      event === 'right' || event === 'down' ? 1 : -1,
      {
        eligible,
        ...(policies.maxScan === undefined ? {} : { maxScan: policies.maxScan }),
      },
    )
    if (!initial.ok) return initial
    target = initial.value
  } else {
    const visibleRows = visibleRowsFor(model, expansion)
    const movement = model.grid.move(current, event, boundary, {
      eligible: (id) => {
        const row = model.rowOfCell(id)
        return row !== null && visibleRows.has(row) && eligible(id)
      },
      ...(policies.maxScan === undefined ? {} : { maxScan: policies.maxScan }),
    })
    if (movement.kind === 'resource-rejected') return { ok: false, error: movement.error }
    target = movement.kind === 'found' ? movement.id : null
  }
  if (target === null) return createMachineUpdate(normalized)
  return createMachineUpdate(
    treeGridState(model, expansion, createCursorState(target), state.selection, 'navigation'),
    [{ type: 'focus', id: target }],
  )
}

function allCells<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
): Sequence<CellID> {
  return model.grid.domain()
}

function visibleCells<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  expansion: ExpansionState<RowID>,
): Sequence<CellID> {
  return memoizeWeakPair(visibleCellViews, model, expansion, createVisibleCells) as Sequence<CellID>
}

function createVisibleCells(owner: object, expansion: object): Sequence<StableID> {
  const model = owner as TreeGridModel<StableID, StableID>
  const rows = visibleRows(model, expansion as ExpansionState<StableID>)
  const ids: StableID[] = []
  for (let index = 0; index < rows.size; index += 1) {
    const row = rows.at(index)
    if (row === null) continue
    const rowIndex = model.rowIndexOf(row)
    if (rowIndex === null) continue
    const cells = model.grid.row(rowIndex)
    if (cells === null) continue
    for (let cellIndex = 0; cellIndex < cells.size; cellIndex += 1) {
      const cell = cells.at(cellIndex)
      if (cell !== null) ids.push(cell)
    }
  }
  const domain = model.grid.domain()
  return new IndexedSequence(
    Object.freeze(ids), domain.maxItems, domain.maxIDCodeUnits,
  ) as Sequence<StableID>
}

function visibleRows<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  expansion: ExpansionState<RowID>,
): Sequence<RowID> {
  return memoizeWeakPair(visibleRowSequences, model, expansion, createVisibleRowSequence) as Sequence<RowID>
}

function createVisibleRowSequence(owner: object, expansion: object): Sequence<StableID> {
  return (owner as TreeGridModel<StableID, StableID>).tree.visible(
    expansion as ExpansionState<StableID>,
  )
}

function visibleRowsFor<RowID extends StableID, CellID extends StableID>(model: TreeGridModel<RowID, CellID>, expansion: ExpansionState<RowID>): ReadonlySet<RowID> {
  return memoizeWeakPair(visibleRowViews, model, expansion, createVisibleRows) as ReadonlySet<RowID>
}

function createVisibleRows(owner: object, expansion: object): ReadonlySet<StableID> {
  return new Set(visibleRows(
    owner as TreeGridModel<StableID, StableID>,
    expansion as ExpansionState<StableID>,
  ).ids)
}

function validateTreeGridState<CellID extends StableID>(
  visible: Sequence<CellID>,
  domain: Sequence<CellID>,
  state: TreeGridState<StableID, CellID>,
): SectileError | null {
  if (!isTreeGridEditMode(state.editMode)) {
    return {
      class: 'transition-rejection',
      code: 'invalid-tree-grid-edit-mode',
      message: 'Tree-grid edit mode must be navigation or editing.',
    }
  }
  if (state.cursor.current !== null && !visible.contains(state.cursor.current)) {
    return {
      class: 'transition-rejection',
      code: 'tree-grid-cursor-hidden',
      message: 'Tree-grid cursor must remain on a visible row.',
      details: { current: state.cursor.current },
    }
  }
  if (state.editMode === 'editing' && state.cursor.current === null) {
    return {
      class: 'transition-rejection',
      code: 'tree-grid-edit-without-cursor',
      message: 'Tree-grid editing requires a current cell.',
    }
  }
  if (state.selection.size > 1 || state.selection.selected.length !== state.selection.size) {
    return {
      class: 'transition-rejection',
      code: 'invalid-tree-grid-selection',
      message: 'Tree-grid selection must contain at most one identity.',
    }
  }
  for (const id of state.selection.selected) {
    if (!domain.contains(id) || !state.selection.has(id)) {
      return {
        class: 'transition-rejection',
        code: 'tree-grid-selection-outside-grid',
        message: 'Tree-grid selection must agree with the cell grid.',
        details: { id },
      }
    }
  }
  if (state.selection.anchor !== null && !domain.contains(state.selection.anchor)) {
    return {
      class: 'transition-rejection',
      code: 'tree-grid-anchor-outside-grid',
      message: 'Tree-grid selection anchor must exist in the cell grid.',
      details: { anchor: state.selection.anchor },
    }
  }
  return null
}

function treeGridState<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  expansion: ExpansionState<RowID>,
  cursor: CursorState<CellID>,
  selection: SelectionState<CellID>,
  editMode: TreeGridEditMode,
): TreeGridState<RowID, CellID> {
  return bindCanonicalState(model, Object.freeze({ expansion, cursor, selection, editMode }))
}

function sameExpansion<ID extends StableID>(
  left: ExpansionState<ID>,
  right: ExpansionState<ID>,
): boolean {
  return left.ids.length === right.ids.length && left.ids.every((id, index) => id === right.ids[index])
}

function isTreeGridEditMode(value: string): value is TreeGridEditMode {
  return value === 'navigation' || value === 'editing'
}

function isTreeGridEvent<RowID extends StableID, CellID extends StableID>(
  value: unknown,
): value is TreeGridEvent<RowID, CellID> {
  if (typeof value === 'string') {
    return value === 'left'
      || value === 'right'
      || value === 'up'
      || value === 'down'
      || isGridEdgeEvent(value)
      || value === 'expand'
      || value === 'collapse'
      || value === 'select'
      || value === 'start-edit'
      || value === 'commit-edit'
      || value === 'cancel-edit'
  }
  return typeof value === 'object' && value !== null
    && 'type' in value && 'id' in value && isStableID(value.id)
    && (value.type === 'focus' || value.type === 'select' || value.type === 'start-edit'
      || (value.type === 'set-expanded' && 'open' in value && typeof value.open === 'boolean'))
}
