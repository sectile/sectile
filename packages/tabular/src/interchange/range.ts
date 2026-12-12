import { fail, ok } from '../foundation.js'
import type {
  TabularCellAddress,
  TabularColumnID,
  TabularGroupID,
  TabularProjectedRow,
  TabularResult,
  TabularRowID,
  TabularWireValue,
} from '../tabular.contracts.js'
import type { TabularTextMatrix } from './text.js'

/** The two ends of a cell range, as a grid profile keeps them. */
export interface TabularCellRangeEnds {
  readonly anchor: TabularCellAddress
  readonly focus: TabularCellAddress
}

/**
 * What a grid projection offers a range read or a paste: its rows, its visible columns, the cursor, the cell
 * range and the test for a writable cell. `DataGridProjection` and `DataTreeGridProjection` satisfy it as they are.
 */
export interface TabularRangeProjection {
  readonly rows: readonly { readonly row: TabularProjectedRow }[]
  readonly columns: {
    readonly start: readonly TabularColumnID[]
    readonly center: readonly TabularColumnID[]
    readonly end: readonly TabularColumnID[]
  }
  readonly cursor: {
    readonly current: TabularCellAddress | { readonly kind: 'detail'; readonly rowID: TabularRowID } | null
  }
  /** The range with its first row and first column as positions in `rows` and in the visible columns; a paste starts there. */
  readonly cellRange: (TabularCellRangeEnds & { readonly firstRowIndex: number; readonly firstColumnIndex: number }) | null
  canEditCell(cell: TabularCellAddress): boolean
}

/** The values of a range, rows by columns, in the order the grid shows them. */
export interface TabularRangeValues {
  readonly columnIDs: readonly TabularColumnID[]
  readonly rowIDs: readonly (TabularRowID | TabularGroupID)[]
  readonly values: readonly (readonly TabularWireValue[])[]
  /** False when a gap, rows the window has not loaded, lies inside the range: those rows are not in `values`. */
  readonly complete: boolean
}

function visibleColumns(projection: TabularRangeProjection): readonly TabularColumnID[] {
  const { start, center, end } = projection.columns
  return end.length === 0 && start.length === 0 ? center : [...start, ...center, ...end]
}

/** The projected position of a row, or -1. Cost: O(rows) with an early exit. */
function rowPosition(projection: TabularRangeProjection, rowID: string): number {
  const rows = projection.rows
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!.row
    if ((row.kind === 'leaf' || row.kind === 'group') && row.id === rowID) return index
  }
  return -1
}

function invalid(message: string): TabularResult<never> {
  return fail('transition-rejection', 'invalid-cell-range', message)
}

/**
 * Reads the values a cell range covers from the loaded rows: the range given, the projection's cell range, or
 * the cursor's cell as a range of one. Detail rows have no cells and are left out; group rows contribute their
 * own cells. A gap inside the range is left out and `complete` says so.
 * Cost: O(rows + cells read); the projection's own range is already bounded by `limits.maxRangeCells`.
 */
export function getTabularRangeValues(projection: TabularRangeProjection, range?: TabularCellRangeEnds): TabularResult<TabularRangeValues> {
  const ends = range ?? projection.cellRange ?? cursorRange(projection)
  if (ends === null) return invalid('There is no cell range and no cursor cell to read.')
  const columns = visibleColumns(projection)
  const firstColumn = columns.indexOf(ends.anchor.columnID)
  const secondColumn = columns.indexOf(ends.focus.columnID)
  const firstRow = rowPosition(projection, ends.anchor.rowID)
  const secondRow = rowPosition(projection, ends.focus.rowID)
  if (firstColumn === -1 || secondColumn === -1 || firstRow === -1 || secondRow === -1) return invalid('Both ends of the range must be projected cells.')
  const columnStart = Math.min(firstColumn, secondColumn)
  const columnEnd = Math.max(firstColumn, secondColumn)
  const rowStart = Math.min(firstRow, secondRow)
  const rowEnd = Math.max(firstRow, secondRow)
  const columnIDs = columns.slice(columnStart, columnEnd + 1)
  const rowIDs: (TabularRowID | TabularGroupID)[] = []
  const values: (readonly TabularWireValue[])[] = []
  let complete = true
  for (let index = rowStart; index <= rowEnd; index += 1) {
    const row = projection.rows[index]!.row
    if (row.kind === 'detail') continue
    if (row.kind === 'gap') { complete = false; continue }
    const cells = row.cells as Readonly<Record<string, TabularWireValue | undefined>>
    const line = new Array<TabularWireValue>(columnIDs.length)
    for (let column = 0; column < columnIDs.length; column += 1) line[column] = cells[columnIDs[column]!] ?? null
    rowIDs.push(row.id)
    values.push(line)
  }
  return ok(Object.freeze({ columnIDs: Object.freeze(columnIDs), rowIDs: Object.freeze(rowIDs), values: Object.freeze(values), complete }))
}

function cursorRange(projection: TabularRangeProjection): TabularCellRangeEnds | null {
  const current = projection.cursor.current
  if (current === null || 'kind' in current) return null
  return Object.freeze({ anchor: current, focus: current })
}

/** One cell a paste writes: its address and the value read from the text. */
export interface TabularPasteChange {
  readonly cell: TabularCellAddress
  readonly value: TabularWireValue
}

/** What a paste would do. `changes` goes to a `commit-values` event. */
export interface TabularPasteMapping {
  readonly changes: readonly TabularPasteChange[]
  /** Cells in the matrix that fell on a cell the grid cannot write: read-only columns and rows, groups, merged cells. */
  readonly skipped: number
  /** Cells in the matrix beyond the last row or column, or past a gap, that were dropped. */
  readonly clipped: number
}

export interface TabularPasteDetails {
  readonly projection: TabularRangeProjection
  /** Turns the text of a pasted field into the value to write; the text itself by default. */
  readonly parse?: (text: string, cell: TabularCellAddress) => TabularWireValue
}

/**
 * Lays a matrix of text over the grid with its first field on `anchor`: fields go right along the visible
 * columns and records go down the projected rows, passing over detail rows. Fields beyond the grid are clipped,
 * and fields that fall on a cell the grid cannot write are skipped, so the rest still pastes. A gap ends the walk,
 * since the rows below it are not known. An empty matrix, or an anchor that is not a projected cell, fails with
 * `invalid-cell-range`. Cost: O(rows walked + fields).
 */
export function mapPasteRange(anchor: TabularCellAddress, matrix: TabularTextMatrix, details: TabularPasteDetails): TabularResult<TabularPasteMapping> {
  const { projection, parse } = details
  const columns = visibleColumns(projection)
  const columnStart = columns.indexOf(anchor.columnID)
  const rowStart = rowPosition(projection, anchor.rowID)
  if (columnStart === -1 || rowStart === -1) return invalid('The paste anchor must be a projected cell.')
  const changes: TabularPasteChange[] = []
  let skipped = 0
  let clipped = 0
  let position = rowStart
  let reachedGap = false
  for (let record = 0; record < matrix.length; record += 1) {
    const fields = matrix[record]!
    while (position < projection.rows.length && projection.rows[position]!.row.kind === 'detail') position += 1
    const row = position < projection.rows.length ? projection.rows[position]!.row : null
    if (row === null || row.kind === 'gap') reachedGap = true
    if (reachedGap || row === null || row.kind === 'detail' || row.kind === 'gap') { clipped += fields.length; continue }
    for (let field = 0; field < fields.length; field += 1) {
      const columnID = columns[columnStart + field]
      if (columnID === undefined) { clipped += fields.length - field; break }
      const cell: TabularCellAddress = { rowID: row.id, columnID }
      if (!projection.canEditCell(cell)) { skipped += 1; continue }
      changes.push(Object.freeze({ cell: Object.freeze(cell), value: parse === undefined ? fields[field]! : parse(fields[field]!, cell) }))
    }
    position += 1
  }
  return ok(Object.freeze({ changes: Object.freeze(changes), skipped, clipped }))
}
