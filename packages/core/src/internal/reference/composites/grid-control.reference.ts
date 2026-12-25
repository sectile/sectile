import type { Grid } from '../../../structures/grid.js'
import type { StableID } from '../../../shared.js'
import type { GridEvent, GridPolicies, GridState, GridStateInput, GridUpdate } from '../../composites/grid-control.composite.js'
import { applyReferenceCellEvent, type ReferenceCellRejection, type ReferenceCellTable } from '../state/cell.reference.js'
import { ReferenceSelectionState } from '../state/selection.reference.js'

export type ReferenceGridResult<ID extends StableID> =
  | { readonly ok: true; readonly value: GridUpdate<ID> }
  | ReferenceCellRejection

export function createReferenceGridState<ID extends StableID>(grid: Grid<ID>, input: GridStateInput<ID> = {}): GridState<ID> {
  const cells = referenceTable(grid).flat()
  const { current = null, anchor = null, editMode = 'navigation' } = input
  const selected = [...new Set(input.selected ?? [])]
  if (current !== null && !cells.includes(current)) throw new TypeError('reference cursor outside grid')
  if (selected.length > 1 || selected.some((id) => !cells.includes(id))) throw new TypeError('reference selection outside grid')
  if (anchor !== null && !cells.includes(anchor)) throw new TypeError('reference anchor outside grid')
  if (editMode !== 'navigation' && editMode !== 'editing') throw new TypeError('reference edit mode')
  if (editMode === 'editing' && current === null) throw new TypeError('reference edit without cursor')
  return { cursor: { current }, selection: new ReferenceSelectionState(selected, anchor), editMode }
}

export function applyReferenceGridEvent<ID extends StableID>(
  grid: Grid<ID>,
  state: GridState<ID>,
  event: GridEvent<ID>,
  policies: GridPolicies<ID> = {},
): ReferenceGridResult<ID> {
  const result = applyReferenceCellEvent('grid', referenceTable(grid), state, event, policies)
  if (!result.ok) return result
  const { current, selection, editMode, commands } = result
  return { ok: true, value: { state: { cursor: { current }, selection, editMode }, commands } }
}

function referenceTable<ID extends StableID>(grid: Grid<ID>): ReferenceCellTable<ID> {
  return Array.from({ length: grid.rowCount }, (_, row) =>
    Array.from({ length: grid.columnCount }, (_, column) => grid.cellAt(row, column)))
}
