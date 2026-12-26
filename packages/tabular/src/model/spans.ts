import { getTabularCellValue } from './cell-values.js'
import type { TabularColumnPartitions } from './columns.js'
import { projectTabularRows } from './window.js'
import type {
  TabularCellAddress,
  TabularCellSpan,
  TabularColumnDefinition,
  TabularColumnID,
  TabularColumnSpanPolicy,
  TabularLeafRow,
  TabularModel,
  TabularRowID,
  TabularSpanDiagnostic,
  TabularSpanEqualityPolicy,
  TabularSpanProjection,
  TabularView,
  TabularWireValue,
} from '../tabular.contracts.js'

/** Diagnostics a projection stores; `diagnosticCount` still counts every one. */
export const TABULAR_SPAN_DIAGNOSTIC_LIMIT = 16

const EMPTY_SPANS: TabularSpanProjection = Object.freeze({
  count: 0,
  cells: new Map(),
  diagnostics: Object.freeze([]),
  diagnosticCount: 0,
})

const NO_DECLARATIONS: readonly TabularColumnDefinition[] = Object.freeze([])
// A schema is immutable, so the columns that declare a span are found once for it.
const declarations = new WeakMap<readonly TabularColumnDefinition[], readonly TabularColumnDefinition[]>()
// One entry per accepted view: the loaded rows, the model's policies and limits and the visible column
// partitions are the only inputs, and each is an immutable owner, so identity decides validity.
const projections = new WeakMap<TabularView, {
  readonly model: Pick<TabularModel, 'spanPolicies' | 'limits'>
  readonly partitions: TabularColumnPartitions
  readonly detailExpansion: readonly TabularRowID[]
  readonly spans: TabularSpanProjection
}>()
const NO_DETAILS: readonly TabularRowID[] = Object.freeze([])

function declaringColumns(columns: readonly TabularColumnDefinition[]): readonly TabularColumnDefinition[] {
  let declared = declarations.get(columns)
  if (declared === undefined) {
    const found = columns.filter((column) => column.rowSpan !== undefined || column.colSpan !== undefined)
    declared = found.length === 0 ? NO_DECLARATIONS : Object.freeze(found)
    declarations.set(columns, declared)
  }
  return declared
}

interface SpanColumn {
  readonly id: TabularColumnID
  readonly index: number
  /** Index of the last column in the same pin partition, which a column span never passes. */
  readonly edge: number
  readonly colSpan: TabularColumnSpanPolicy | null
  readonly rowSpan: { readonly equal: TabularSpanEqualityPolicy | null } | null
}

/**
 * The merged cells of the loaded rows under the visible columns, built once per accepted view and
 * partition set. A span-free schema costs one lookup per view. Otherwise the cost is
 * O(loaded rows * columns that declare a span + covered cells): every row is visited once per span
 * column, and a merged run is scanned once, because its rows are claimed as it grows and the scan stops
 * at the first row that is not equal or already claimed. Rows that are not leaves (groups, gaps, details)
 * end a run, so a span never crosses a group, the page edge or the loaded window's edge, and no span
 * exceeds `limits.maxCellSpan`. The first owner in row-major order keeps a contested cell.
 */
export function projectTabularSpans(
  model: Pick<TabularModel, 'spanPolicies' | 'limits'>,
  view: TabularView | null,
  details: { readonly partitions: TabularColumnPartitions; readonly detailExpansion?: readonly TabularRowID[] },
): TabularSpanProjection {
  if (view === null) return EMPTY_SPANS
  const declared = declaringColumns(view.columnSchema.columns)
  if (declared.length === 0) return EMPTY_SPANS
  const { partitions } = details
  const detailExpansion = details.detailExpansion ?? NO_DETAILS
  const retained = projections.get(view)
  if (retained !== undefined && retained.model === model && retained.partitions === partitions && retained.detailExpansion === detailExpansion) return retained.spans
  const spans = computeSpans(model, view, details, declared)
  projections.set(view, { model, partitions, detailExpansion, spans })
  return spans
}

/** The merged cell that holds this cell, or null. The cell is covered when its address is not the owner's. */
export function getTabularCellSpan(spans: TabularSpanProjection, cell: TabularCellAddress): TabularCellSpan | null {
  return spans.count === 0 ? null : spans.cells.get(cell.rowID)?.get(cell.columnID) ?? null
}

/** Whether another cell owns this one's place. */
export function isTabularCellCovered(span: TabularCellSpan | null, cell: TabularCellAddress): boolean {
  return span !== null && (span.owner.rowID !== cell.rowID || span.owner.columnID !== cell.columnID)
}

function computeSpans(
  model: Pick<TabularModel, 'spanPolicies' | 'limits'>,
  view: TabularView,
  details: { readonly partitions: TabularColumnPartitions; readonly detailExpansion?: readonly TabularRowID[] },
  declared: readonly TabularColumnDefinition[],
): TabularSpanProjection {
  const { partitions } = details
  const ordered = [...partitions.start, ...partitions.center, ...partitions.end]
  const startEdge = partitions.start.length - 1
  const centerEdge = startEdge + partitions.center.length
  const indexes = new Map<TabularColumnID, number>()
  for (let index = 0; index < ordered.length; index += 1) indexes.set(ordered[index]!, index)
  const diagnostics: TabularSpanDiagnostic[] = []
  let diagnosticCount = 0
  const report = (diagnostic: TabularSpanDiagnostic): void => {
    diagnosticCount += 1
    if (diagnostics.length < TABULAR_SPAN_DIAGNOSTIC_LIMIT) diagnostics.push(Object.freeze(diagnostic))
  }
  const columns: SpanColumn[] = []
  for (const definition of declared) {
    const index = indexes.get(definition.id)
    if (index === undefined) continue
    let colSpan: TabularColumnSpanPolicy | null = null
    if (definition.colSpan !== undefined) {
      colSpan = model.spanPolicies.colSpan?.[definition.colSpan.policy] ?? null
      if (colSpan === null) report({ code: 'unknown-span-policy', columnID: definition.id, policy: definition.colSpan.policy })
    }
    let rowSpan: SpanColumn['rowSpan'] = null
    if (definition.rowSpan !== undefined) {
      const key = definition.rowSpan.equality
      const equal = key === undefined ? null : model.spanPolicies.equality?.[key] ?? null
      if (key !== undefined && equal === null) report({ code: 'unknown-span-policy', columnID: definition.id, policy: key })
      else rowSpan = { equal }
    }
    if (colSpan === null && rowSpan === null) continue
    columns.push({ id: definition.id, index, edge: index <= startEdge ? startEdge : index <= centerEdge ? centerEdge : ordered.length - 1, colSpan, rowSpan })
  }
  if (columns.length === 0) {
    return diagnosticCount === 0 ? EMPTY_SPANS : Object.freeze({ count: 0, cells: new Map(), diagnostics: Object.freeze(diagnostics), diagnosticCount })
  }
  columns.sort((left, right) => left.index - right.index)
  const rows = projectTabularRows(view, details.detailExpansion)
  const ceiling = model.limits.maxCellSpan
  const cells = new Map<TabularRowID, Map<TabularColumnID, TabularCellSpan>>()
  let count = 0
  const claimed = (rowID: TabularRowID, columnID: TabularColumnID): TabularCellSpan | undefined => cells.get(rowID)?.get(columnID)
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex]!
    if (row.kind !== 'leaf') continue
    for (const column of columns) {
      if (claimed(row.id, column.id) !== undefined) continue
      const owner: TabularCellAddress = Object.freeze({ rowID: row.id, columnID: column.id })
      let columnSpan = 1
      if (column.colSpan !== null) {
        const requested = requestedColumnSpan(column.colSpan, row, column.id)
        if (requested === null) report({ code: 'invalid-span', owner })
        else {
          columnSpan = Math.min(requested, ceiling, column.edge - column.index + 1)
          for (let offset = 1; offset < columnSpan; offset += 1) {
            const blocker = claimed(row.id, ordered[column.index + offset]!)
            if (blocker === undefined) continue
            report({ code: 'span-overlap', owner, blockedBy: blocker.owner })
            columnSpan = offset
            break
          }
        }
      }
      let rowSpan = 1
      if (column.rowSpan !== null) {
        let previous = getTabularCellValue(row.cells, column.id)
        while (previous !== null && rowSpan < ceiling) {
          const next = rows[rowIndex + rowSpan]
          if (next === undefined || next.kind !== 'leaf') break
          const value = getTabularCellValue(next.cells, column.id)
          if (value === null) break
          let equal: boolean
          try { equal = (column.rowSpan.equal ?? sameValue)(previous, value, column.id) } catch {
            report({ code: 'invalid-span', owner })
            break
          }
          if (!equal) break
          let blocker: TabularCellSpan | undefined
          for (let offset = 0; offset < columnSpan && blocker === undefined; offset += 1) blocker = claimed(next.id, ordered[column.index + offset]!)
          if (blocker !== undefined) {
            report({ code: 'span-overlap', owner, blockedBy: blocker.owner })
            break
          }
          previous = value
          rowSpan += 1
        }
      }
      if (rowSpan === 1 && columnSpan === 1) continue
      const span: TabularCellSpan = Object.freeze({ owner, rows: rowSpan, columns: columnSpan })
      count += 1
      for (let rowOffset = 0; rowOffset < rowSpan; rowOffset += 1) {
        const covered = rows[rowIndex + rowOffset] as TabularLeafRow
        let byColumn = cells.get(covered.id)
        if (byColumn === undefined) {
          byColumn = new Map()
          cells.set(covered.id, byColumn)
        }
        for (let offset = 0; offset < columnSpan; offset += 1) byColumn.set(ordered[column.index + offset]!, span)
      }
    }
  }
  return count === 0 && diagnosticCount === 0 ? EMPTY_SPANS : Object.freeze({
    count,
    cells,
    diagnostics: Object.freeze(diagnostics),
    diagnosticCount,
  })
}

function requestedColumnSpan(policy: TabularColumnSpanPolicy, row: TabularLeafRow, columnID: TabularColumnID): number | null {
  let requested: unknown
  try { requested = policy(row, columnID) } catch { return null }
  return typeof requested === 'number' && Number.isSafeInteger(requested) && requested >= 1 ? requested : null
}

/** Strict equality of primitive values; a value that is not a primitive merges only through a policy. */
function sameValue(left: TabularWireValue, right: TabularWireValue): boolean {
  return typeof left !== 'object' && left === right
}
