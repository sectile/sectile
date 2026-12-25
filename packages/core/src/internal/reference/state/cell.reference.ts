import type { StableID } from '../../../shared.js'
import type { CellCommand, CellEditMode, CellEvent, CellPolicies, CellState } from '../../state/cell.state.js'
import type { SelectionState } from '../../state/selection.state.js'
import { ReferenceSelectionState } from './selection.reference.js'

export interface ReferenceCellRejection {
  readonly ok: false
  readonly errorClass: 'transition-rejection' | 'resource-rejection'
  readonly errorCode: string
}

export interface ReferenceCellOutcome<ID extends StableID> {
  readonly ok: true
  readonly current: ID | null
  readonly selection: SelectionState<ID>
  readonly editMode: CellEditMode
  readonly commands: readonly CellCommand<ID>[]
}

/** The rows that a person sees, from the top, each with its cells by column. */
export type ReferenceCellTable<ID extends StableID> = readonly (readonly (ID | null)[])[]

/** Applies the events that a grid and a tree grid share by walking a plain table. */
export function applyReferenceCellEvent<ID extends StableID>(
  name: 'grid' | 'tree-grid',
  table: ReferenceCellTable<ID>,
  state: CellState<ID>,
  event: CellEvent<ID>,
  policies: CellPolicies<ID>,
): ReferenceCellOutcome<ID> | ReferenceCellRejection {
  const usable = (id: ID | null | undefined): id is ID => id != null && policies.eligible?.(id) !== false
  const current = state.cursor.current, editing = state.editMode === 'editing'
  const same: ReferenceCellOutcome<ID> = { ok: true, current, selection: state.selection, editMode: state.editMode, commands: [] }

  if (typeof event === 'object') {
    if (!table.some((row) => row.includes(event.id)) || !usable(event.id)) return rejected(`${name}-target-unavailable`)
    const selection = event.type === 'select' ? new ReferenceSelectionState([event.id], event.id) : state.selection
    if (editing && event.id === current) return { ...same, selection }
    const ending = editing ? referenceEditEnd(name, current!, policies) : null
    if (ending !== null && 'ok' in ending) return ending
    return {
      ok: true,
      current: event.id,
      selection,
      editMode: event.type === 'start-edit' ? 'editing' : 'navigation',
      commands: [
        ...(ending === null ? [] : [ending]),
        { type: 'focus', id: event.id },
        ...(event.type === 'start-edit' ? [{ type: 'begin-edit', id: event.id } as const] : []),
      ],
    }
  }
  if (event === 'leave') {
    const ending = editing ? referenceEditEnd(name, current!, policies) : null
    return ending === null || 'ok' in ending ? same : { ...same, editMode: 'navigation', commands: [ending] }
  }
  if (event === 'commit-edit' || event === 'cancel-edit') {
    if (!editing) return rejected(`${name}-not-editing`)
    if (event === 'commit-edit' && policies.editValid?.(current!) === false) return rejected(`${name}-edit-invalid`)
    return { ...same, editMode: 'navigation', commands: [{ type: event, id: current! }] }
  }
  if (event === 'select' || event === 'start-edit') {
    if (current === null) return rejected('no-cursor')
    if (!usable(current)) return rejected(`${name}-target-unavailable`)
    if (event === 'select') return { ...same, selection: new ReferenceSelectionState([current], current) }
    return editing ? same : { ...same, editMode: 'editing', commands: [{ type: 'begin-edit', id: current }] }
  }
  if (editing) return rejected(`${name}-edit-active`)

  const path = referencePath(table, state, event, policies)
  const ceiling = policies.maxScan ?? Number.MAX_SAFE_INTEGER
  if (!Number.isSafeInteger(ceiling) || ceiling < 0) return rejected('invalid-scan-ceiling', 'resource-rejection')
  if (path.entry !== undefined && usable(path.entry)) return moved(same, path.entry)
  for (const [scanned, id] of path.cells.entries()) {
    if (scanned === ceiling) return rejected('scan-ceiling-reached', 'resource-rejection')
    if (usable(id)) return id === current ? same : moved(same, id)
  }
  return same
}

/** What a running edit becomes when the person goes elsewhere. */
export function referenceEditEnd<ID extends StableID>(
  name: 'grid' | 'tree-grid',
  id: ID,
  policies: CellPolicies<ID>,
): CellCommand<ID> | ReferenceCellRejection {
  if (policies.editLeave === 'keep') return rejected(`${name}-edit-active`)
  if (policies.editLeave === 'cancel') return { type: 'cancel-edit', id }
  return policies.editValid?.(id) === false ? rejected(`${name}-edit-invalid`) : { type: 'commit-edit', id }
}

/** The cells in the order in which a movement looks at them. `entry` is the chosen cell that a first move enters at. */
function referencePath<ID extends StableID>(
  table: ReferenceCellTable<ID>,
  state: CellState<ID>,
  event: Exclude<Extract<CellEvent<ID>, string>, 'leave' | 'commit-edit' | 'cancel-edit' | 'select' | 'start-edit'>,
  policies: CellPolicies<ID>,
): { readonly cells: readonly (ID | null)[]; readonly entry?: ID | undefined } {
  const cellsOf = (row: readonly (ID | null)[]): ID[] => row.filter((id) => id !== null)
  const all = table.flatMap(cellsOf)
  const current = state.cursor.current
  const rowIndex = current === null ? -1 : table.findIndex((row) => row.includes(current))
  const forward = event === 'right' || event === 'down' || event === 'row-start' || event === 'first'
  const ordered = <Item>(items: readonly Item[]): readonly Item[] => forward ? items : [...items].reverse()
  if (event === 'first' || event === 'last') return { cells: ordered(all) }
  if (event === 'row-start' || event === 'row-end') return { cells: ordered(rowIndex < 0 ? all : cellsOf(table[rowIndex]!)) }
  if (current === null || rowIndex < 0) {
    return { cells: ordered(all), entry: all.find((id) => state.selection.selected.includes(id)) }
  }
  const row = table[rowIndex]!, column = row.indexOf(current)
  const horizontal = event === 'left' || event === 'right'
  const axis = horizontal ? row : table.map((candidate) => candidate[column] ?? null)
  const at = horizontal ? column : rowIndex
  const beyond = axis.slice(at + 1), before = axis.slice(0, at)
  const wraps = policies.boundary === 'wrap-axis'
  return { cells: forward ? [...beyond, ...(wraps ? before : [])] : [...before.reverse(), ...(wraps ? beyond.reverse() : [])] }
}

function moved<ID extends StableID>(same: ReferenceCellOutcome<ID>, id: ID): ReferenceCellOutcome<ID> {
  return { ...same, current: id, commands: [{ type: 'focus', id }] }
}

function rejected(
  errorCode: string,
  errorClass: ReferenceCellRejection['errorClass'] = 'transition-rejection',
): ReferenceCellRejection {
  return { ok: false, errorClass, errorCode }
}
