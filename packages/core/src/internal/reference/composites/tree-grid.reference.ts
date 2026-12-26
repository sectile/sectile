import type { StableID } from '../../../shared.js'
import type { Expansion } from '../../../structures/tree.js'
import type {
  TreeGridCommand,
  TreeGridEvent,
  TreeGridModel,
  TreeGridPolicies,
  TreeGridState,
  TreeGridStateInput,
  TreeGridUpdate,
} from '../../composites/tree-grid.composite.js'
import {
  applyReferenceCellEvent,
  referenceEditEnd,
  type ReferenceCellRejection,
  type ReferenceCellTable,
} from '../state/cell.reference.js'
import { ReferenceSelectionState } from '../state/selection.reference.js'

export type ReferenceTreeGridResult<
  RowID extends StableID,
  CellID extends StableID,
> =
  | { readonly ok: true; readonly value: TreeGridUpdate<RowID, CellID> }
  | ReferenceCellRejection

export function createReferenceTreeGridState<
  RowID extends StableID,
  CellID extends StableID,
>(
  model: TreeGridModel<RowID, CellID>,
  input: TreeGridStateInput<RowID, CellID> = {},
): TreeGridState<RowID, CellID> {
  const expansion = referenceExpansion(model, input.expanded ?? [])
  const shown = referenceTable(model, expansion).flat()
  const cells = model.rowIDs.flatMap((id) => rowCells(model, id))
  const { current = null, anchor = null, editMode = 'navigation' } = input
  const selected = [...new Set(input.selected ?? [])]
  if (current !== null && !shown.includes(current)) throw new TypeError('reference cursor hidden')
  if (selected.length > 1 || selected.some((id) => !cells.includes(id))) throw new TypeError('reference selection outside grid')
  if (anchor !== null && !cells.includes(anchor)) throw new TypeError('reference anchor outside grid')
  if (editMode !== 'navigation' && editMode !== 'editing') throw new TypeError('reference edit mode invalid')
  if (editMode === 'editing' && current === null) throw new TypeError('reference edit without cursor')
  return { expansion, cursor: { current }, selection: new ReferenceSelectionState(selected, anchor), editMode }
}

export function applyReferenceTreeGridEvent<
  RowID extends StableID,
  CellID extends StableID,
>(
  model: TreeGridModel<RowID, CellID>,
  state: TreeGridState<RowID, CellID>,
  event: TreeGridEvent<RowID, CellID>,
  policies: TreeGridPolicies<CellID> = {},
): ReferenceTreeGridResult<RowID, CellID> {
  const current = state.cursor.current
  if (event === 'expand' || event === 'collapse') {
    const row = current === null ? undefined : model.rowIDs.find((id) => rowCells(model, id).includes(current))
    return row === undefined
      ? { ok: false, errorClass: 'transition-rejection', errorCode: 'no-cursor' }
      : referenceSetExpanded(model, state, { id: row, open: event === 'expand' }, policies)
  }
  if (typeof event === 'object' && event.type === 'set-expanded') {
    return model.rowIDs.includes(event.id)
      ? referenceSetExpanded(model, state, event, policies)
      : { ok: false, errorClass: 'transition-rejection', errorCode: 'tree-grid-row-outside-tree' }
  }
  const result = applyReferenceCellEvent('tree-grid', referenceTable(model, state.expansion), state, event, policies)
  if (!result.ok) return result
  const { selection, editMode, commands } = result
  return { ok: true, value: { state: { expansion: state.expansion, cursor: { current: result.current }, selection, editMode }, commands } }
}

function referenceSetExpanded<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  state: TreeGridState<RowID, CellID>,
  event: { readonly id: RowID; readonly open: boolean },
  policies: TreeGridPolicies<CellID>,
): ReferenceTreeGridResult<RowID, CellID> {
  if (model.tree.isLeaf(event.id) !== false || state.expansion.has(event.id) === event.open) {
    return { ok: true, value: { state, commands: [] } }
  }
  const expansion = referenceExpansion(model, event.open
    ? [...state.expansion.ids, event.id]
    : state.expansion.ids.filter((id) => id !== event.id))
  const shown = referenceTable(model, expansion).flat(), current = state.cursor.current
  const usable = (id: CellID | null | undefined): id is CellID => id != null && policies.eligible?.(id) !== false
  if (current === null) {
    const first = rowCells(model, event.id).find((id) => shown.includes(id) && usable(id)) ?? null
    return { ok: true, value: { state: { ...state, expansion, cursor: { current: first } }, commands: [] } }
  }
  if (shown.includes(current)) return { ok: true, value: { state: { ...state, expansion }, commands: [] } }

  const ending = state.editMode === 'editing' ? referenceEditEnd('tree-grid', current, policies) : null
  if (ending !== null && 'ok' in ending) return ending
  const column = model.grid.positionOf(current)!.column
  const candidates = (model.tree.ancestorsOf(model.rowOfCell(current)!) ?? []).flatMap((id) => {
    const cells = rowCells(model, id)
    return [...cells.slice(column), ...cells.slice(0, column).reverse()]
  })
  const target = [...candidates, ...state.selection.selected, ...shown].find((id) => usable(id) && shown.includes(id)) ?? null
  const commands: TreeGridCommand<CellID>[] = ending === null ? [] : [ending]
  if (target !== null) commands.push({ type: 'focus', id: target })
  return { ok: true, value: { state: { expansion, cursor: { current: target }, selection: state.selection, editMode: 'navigation' }, commands } }
}

function referenceExpansion<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  requested: Iterable<RowID>,
): Expansion<RowID> {
  const requestedSet = new Set(requested)
  const ids = model.rowIDs.filter((id) => requestedSet.has(id) && model.tree.isLeaf(id) === false)
  return { ids, size: ids.length, has: (id: RowID) => ids.includes(id) }
}

function referenceTable<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  expansion: Expansion<RowID>,
): ReferenceCellTable<CellID> {
  return model.rowIDs
    .filter((id) => (model.tree.ancestorsOf(id) ?? []).every((ancestor) => expansion.has(ancestor)))
    .map((id) => rowCells(model, id))
}

function rowCells<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  id: RowID,
): readonly (CellID | null)[] {
  const row = model.rowIDs.indexOf(id)
  return Array.from({ length: model.grid.columnCount }, (_, column) => model.grid.cellAt(row, column))
}
