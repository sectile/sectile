import type { StableID } from '@sectile/core'
import type { Sequence } from '@sectile/core/sequence'
import type { TrackRange } from '../track.js'

export interface GridRegion<ID extends StableID = StableID> {
  readonly id: ID
  readonly row: number
  readonly column: number
  readonly rowSpan?: number
  readonly columnSpan?: number
}

/** Whether two regions cover the same tracks, of a grid that names them by number or by ID. */
export function sameGridRegion<Region extends Omit<GridRegion, 'row' | 'column'> & { readonly row: unknown; readonly column: unknown }>(left: Region, right: Region): boolean {
  return left.id === right.id && left.row === right.row && left.column === right.column
    && (left.rowSpan ?? 1) === (right.rowSpan ?? 1) && (left.columnSpan ?? 1) === (right.columnSpan ?? 1)
}

export interface IndexedRegion<ID extends StableID> {
  readonly value: GridRegion<ID>
  readonly index: number
  readonly rowEnd: number
  readonly columnEnd: number
}

interface RegionNode<ID extends StableID> {
  readonly region: IndexedRegion<ID>
  readonly maxRowEnd: number
  readonly left: RegionNode<ID> | null
  readonly right: RegionNode<ID> | null
}

export interface GridInternals<ID extends StableID> {
  readonly root: RegionNode<ID> | null
  readonly byID: ReadonlyMap<ID, IndexedRegion<ID>> | null
  readonly dense: DenseGridInternals<ID> | null
}

export interface DenseGridInternals<ID extends StableID> {
  readonly domain: Sequence<ID>
  readonly columnCount: number
}

export const gridInternals: WeakMap<object, GridInternals<StableID>> = /* @__PURE__ */ new WeakMap()

export function buildRegionTree<ID extends StableID>(regions: readonly IndexedRegion<ID>[], from: number, to: number): RegionNode<ID> | null {
  if (from >= to) return null
  const middle = (from + to) >>> 1
  const left = buildRegionTree(regions, from, middle)
  const right = buildRegionTree(regions, middle + 1, to)
  const region = regions[middle]!
  return Object.freeze({ region, left, right, maxRowEnd: Math.max(region.rowEnd, left?.maxRowEnd ?? 0, right?.maxRowEnd ?? 0) })
}

export function queryRows<ID extends StableID>(node: RegionNode<ID> | null, start: number, end: number, output: IndexedRegion<ID>[]): void {
  if (node === null || node.maxRowEnd <= start) return
  if (node.left !== null) queryRows(node.left, start, end, output)
  if (node.region.value.row < end && node.region.rowEnd > start) output.push(node.region)
  if (node.region.value.row < end) queryRows(node.right, start, end, output)
}

export function trackGridPrefetchFits(
  state: object,
  baseRows: TrackRange, rows: TrackRange, baseColumns: number, columns: number, maxItems: number,
  pinnedRows = 0,
): boolean {
  const baseRowCount = baseRows.end - baseRows.start
  const addedRows = rows.end - rows.start - baseRowCount
  const addedColumns = columns - baseColumns
  if (addedRows * columns + (baseRowCount + pinnedRows) * addedColumns > maxItems) return false
  const root = gridInternals.get(state)?.root ?? null
  if (root === null || (rows.start === baseRows.start && rows.end === baseRows.end)) return true
  // A sparse row query visits off-axis regions too. Bound the extra row work
  // before it can reach the candidate array, even when few extra cells are visible.
  const remaining = countRowsWithinBudget(root, rows.start, Math.min(rows.end, baseRows.start), maxItems)
  return remaining >= 0 && countRowsWithinBudget(root, Math.max(rows.start, baseRows.end), rows.end, remaining) >= 0
}

function countRowsWithinBudget<ID extends StableID>(node: RegionNode<ID> | null, start: number, end: number, remaining: number): number {
  if (node === null || start >= end || node.maxRowEnd <= start) return remaining
  remaining = countRowsWithinBudget(node.left, start, end, remaining)
  if (remaining < 0 || node.region.value.row >= end) return remaining
  if (node.region.rowEnd > start && --remaining < 0) return remaining
  return countRowsWithinBudget(node.right, start, end, remaining)
}
