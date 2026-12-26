import { fail, ok, sameIDs } from '../foundation.js'
import type {
  TabularColumnDefinition,
  TabularColumnID,
  TabularColumnExtents,
  TabularColumnMoveTarget,
  TabularColumnSchema,
  TabularColumnState,
  TabularHeaderLayout,
  TabularHeaderNode,
  TabularLimits,
  TabularPinOffsets,
  TabularPinRegion,
  TabularResult,
} from '../tabular.contracts.js'

export interface TabularColumnPartitions {
  readonly start: readonly TabularColumnID[]
  readonly center: readonly TabularColumnID[]
  readonly end: readonly TabularColumnID[]
}

/** Project an accepted schema over canonical one-based visible column indexes. */
export function projectTabularHeaders(
  schema: Pick<TabularColumnSchema, 'columns' | 'headers'>,
  columnIndexes: ReadonlyMap<TabularColumnID, number>,
): readonly TabularHeaderLayout[] {
  const source: readonly TabularHeaderNode[] = schema.headers.length
    ? schema.headers
    : schema.columns.map((column) => ({
        kind: 'column' as const,
        id: column.headerNodeID ?? column.id,
        columnID: column.id,
        ...(column.label === undefined ? {} : { label: column.label }),
      }))
  const maximumDepth = Math.max(0, ...source.map(headerNodeDepth))
  const output: TabularHeaderLayout[] = []
  type Interval = { readonly start: number; readonly end: number; readonly count: number }
  const visit = (node: TabularHeaderNode, depth: number): Interval | null => {
    if (node.kind === 'column') {
      const index = columnIndexes.get(node.columnID)
      if (index === undefined) return null
      output.push(Object.freeze({ headerNodeID: node.id, columnID: node.columnID, columnIndex: index, colSpan: 1, rowSpan: maximumDepth - depth + 1, depth }))
      return { start: index, end: index, count: 1 }
    }
    let start = Number.MAX_SAFE_INTEGER
    let end = -1
    let count = 0
    for (const child of node.children) {
      const interval = visit(child, depth + 1)
      if (interval === null) continue
      start = Math.min(start, interval.start)
      end = Math.max(end, interval.end)
      count += interval.count
    }
    if (count === 0) return null
    const span = end - start + 1
    output.push(Object.freeze({ headerNodeID: node.id, columnID: null, columnIndex: start, colSpan: span, rowSpan: 1, depth }))
    return { start, end, count }
  }
  for (const node of source) visit(node, 0)
  return Object.freeze(output)
}

function headerNodeDepth(node: TabularHeaderNode): number {
  return node.kind === 'column' ? 0 : 1 + Math.max(0, ...node.children.map(headerNodeDepth))
}

const headerRowCounts = new WeakMap<object, number>()

/**
 * Rows the header occupies: one more than the deepest header node, zero without columns. It depends
 * on the accepted schema alone, so it is computed once per immutable schema and does not change when
 * columns are reordered, hidden or resized.
 */
export function getTabularHeaderRowCount(schema: Pick<TabularColumnSchema, 'columns' | 'headers'>): number {
  let count = headerRowCounts.get(schema)
  if (count === undefined) {
    count = schema.headers.length === 0
      ? (schema.columns.length === 0 ? 0 : 1)
      : 1 + Math.max(0, ...schema.headers.map(headerNodeDepth))
    headerRowCounts.set(schema, count)
  }
  return count
}

const columnDomains = new WeakMap<object, {
  readonly columns: readonly TabularColumnDefinition[]
  readonly headers: readonly TabularHeaderNode[]
}>()
const projectedColumnPartitions = new WeakMap<object, TabularColumnPartitions>()
type CanonicalColumnState = TabularColumnState

export function createTabularColumnState(
  columns: readonly TabularColumnDefinition[],
  headers: readonly TabularHeaderNode[] = Object.freeze([]),
): TabularColumnState {
  return markColumnState(putLeadingFirst({
    order: columns.map((column) => column.id),
    hidden: columns.filter((column) => column.initialVisible === false).map((column) => column.id),
    pinnedStart: columns.filter((column) => column.initialPin === 'start').map((column) => column.id),
    pinnedEnd: columns.filter((column) => column.initialPin === 'end').map((column) => column.id),
  }, columns), columns, headers)
}

/** The state with the leading column of the schema in its place, whatever the lists said about it. Cost: O(columns). */
function putLeadingFirst(state: TabularColumnState, columns: readonly TabularColumnDefinition[]): TabularColumnState {
  const id = columns.find((column) => column.leading === true)?.id
  if (id === undefined) return state
  const first = (ids: readonly TabularColumnID[]): TabularColumnID[] => [id, ...ids.filter((other) => other !== id)]
  const pinned = state.pinnedStart.some((other) => other !== id && !state.hidden.includes(other))
  return {
    order: first(state.order),
    hidden: state.hidden,
    pinnedStart: pinned ? first(state.pinnedStart) : state.pinnedStart.filter((other) => other !== id),
    pinnedEnd: state.pinnedEnd.filter((other) => other !== id),
  }
}

/** The leading column of the schema that the state was canonicalized with. */
function leadingColumnOf(state: TabularColumnState): TabularColumnID | undefined {
  return columnDomains.get(state)?.columns.find((column) => column.leading === true)?.id
}

export function canonicalizeTabularColumnState(
  state: TabularColumnState,
  columns: readonly TabularColumnDefinition[],
  headers: readonly TabularHeaderNode[] = Object.freeze([]),
): TabularResult<TabularColumnState> {
  if (state === null || typeof state !== 'object' || Array.isArray(state)) {
    return fail('construction', 'invalid-controlled-shape', 'Column state must be an object.')
  }
  const current = columnDomains.get(state)
  if (current?.columns === columns && current.headers === headers) return ok(state)
  const domain = new Set(columns.map((column) => column.id))
  if (!Array.isArray(state.order) || state.order.length !== domain.size
    || new Set(state.order).size !== state.order.length
    || state.order.some((id) => !domain.has(id))) {
    return fail('construction', 'invalid-controlled-shape', 'Column order must be a permutation of the model columns.')
  }
  for (const [label, ids] of [['hidden', state.hidden], ['pinnedStart', state.pinnedStart], ['pinnedEnd', state.pinnedEnd]] as const) {
    if (!Array.isArray(ids) || new Set(ids).size !== ids.length || ids.some((id) => !domain.has(id))) {
      return fail('construction', 'invalid-controlled-shape', `${label} must contain unique model column IDs.`)
    }
  }
  const pinnedEnd = new Set(state.pinnedEnd)
  if (state.pinnedStart.some((id) => pinnedEnd.has(id))) {
    return fail('construction', 'invalid-controlled-shape', 'A column cannot be pinned to both logical edges.')
  }
  const normalized = markColumnState(putLeadingFirst(state, columns), columns, headers)
  const topology = validateTabularHeaderProjection(normalized, headers)
  return topology.ok ? ok(normalized) : topology
}

export function reconcileTabularColumns(
  previousColumns: readonly TabularColumnDefinition[],
  previousState: TabularColumnState,
  nextColumns: readonly TabularColumnDefinition[],
  limits: TabularLimits,
  nextHeaders: readonly TabularHeaderNode[] = Object.freeze([]),
): TabularResult<TabularColumnState> {
  if (nextColumns.length > limits.maxColumns) {
    return fail('resource-rejection', 'column-ceiling-exceeded', 'Column schema exceeds the configured ceiling.', {
      actual: nextColumns.length,
      ceiling: limits.maxColumns,
    })
  }
  const previousDomain = new Set(previousColumns.map((column) => column.id))
  const nextByID = new Map(nextColumns.map((column) => [column.id, column]))
  if (nextByID.size !== nextColumns.length) {
    return fail('transition-rejection', 'duplicate-identity', 'Next column schema identities must be unique.')
  }
  if (previousState.order.length !== previousDomain.size
    || new Set(previousState.order).size !== previousState.order.length
    || previousState.order.some((id) => !previousDomain.has(id))) {
    return fail('transition-rejection', 'invalid-controlled-shape', 'Previous column order is invalid for its schema.')
  }
  const order = previousState.order.filter((id) => nextByID.has(id))
  const hidden = previousState.hidden.filter((id) => nextByID.has(id))
  const pinnedStart = previousState.pinnedStart.filter((id) => nextByID.has(id))
  const pinnedEnd = previousState.pinnedEnd.filter((id) => nextByID.has(id))
  const inserted = nextColumns.filter((column) => !previousDomain.has(column.id))
  const placement = inserted.length === 0 || order.length === 0 ? null : columnPlacement(nextColumns, nextHeaders)
  for (const { id, initialVisible, initialPin } of inserted) {
    const neighbour = placement === null ? null : placeColumn(order, hidden, id, placement)
    if (neighbour === null) order.push(id)
    if (initialVisible === false) hidden.push(id)
    // A header group is pinned as a whole, so a column that joins one goes where the group is.
    const pin = neighbour === null || neighbour.group === null ? initialPin
      : pinnedStart.includes(neighbour.id) ? 'start' : pinnedEnd.includes(neighbour.id) ? 'end' : 'center'
    if (pin === 'start') pinnedStart.push(id)
    else if (pin === 'end') pinnedEnd.push(id)
  }
  return canonicalizeTabularColumnState({ order, hidden, pinnedStart, pinnedEnd }, nextColumns, nextHeaders)
}

interface HeaderBranch {
  readonly parent: HeaderBranch | null
  readonly position: number
  /** The columns of each child, in schema order. */
  readonly children: readonly (readonly TabularColumnID[])[]
}

/** Where the schema puts each column: the branch of the header that holds it, and its place there. Cost: O(columns * header depth). */
function columnPlacement(
  columns: readonly TabularColumnDefinition[],
  headers: readonly TabularHeaderNode[],
): ReadonlyMap<TabularColumnID, { readonly branch: HeaderBranch; readonly position: number }> {
  const places = new Map<TabularColumnID, { readonly branch: HeaderBranch; readonly position: number }>()
  const leavesOf = (node: TabularHeaderNode): readonly TabularColumnID[] => node.kind === 'column' ? [node.columnID] : node.children.flatMap(leavesOf)
  const visit = (nodes: readonly TabularHeaderNode[], parent: HeaderBranch | null, position: number): void => {
    const branch: HeaderBranch = { parent, position, children: nodes.map(leavesOf) }
    nodes.forEach((node, index) => {
      if (node.kind === 'column') places.set(node.columnID, { branch, position: index })
      else visit(node.children, branch, index)
    })
  }
  visit(headers.length > 0 ? headers : columns.map(({ id }) => ({ kind: 'column', id, columnID: id })), null, 0)
  return places
}

/**
 * Puts a new column beside its nearest neighbour in the schema: after the one before it, else before the one after it,
 * first within its own header group and then within the groups around it. The neighbour's group is null when the two
 * only share the top level. Cost: O(columns).
 */
function placeColumn(
  order: TabularColumnID[],
  hidden: readonly TabularColumnID[],
  columnID: TabularColumnID,
  placement: ReturnType<typeof columnPlacement>,
): { readonly id: TabularColumnID; readonly group: HeaderBranch | null } | null {
  const place = placement.get(columnID)
  let branch = place?.branch ?? null
  let position = place?.position ?? 0
  while (branch !== null) {
    const group = branch.parent === null ? null : branch
    for (let index = position - 1; index >= 0; index -= 1) {
      const at = edgeOfColumns(order, hidden, branch.children[index]!, true)
      if (at === -1) continue
      order.splice(at + 1, 0, columnID)
      return { id: order[at]!, group }
    }
    for (let index = position + 1; index < branch.children.length; index += 1) {
      const at = edgeOfColumns(order, hidden, branch.children[index]!, false)
      if (at === -1) continue
      order.splice(at, 0, columnID)
      return { id: order[at + 1]!, group }
    }
    position = branch.position
    branch = branch.parent
  }
  return null
}

/** The first or last place that some columns take in the order. A hidden one counts only where none of them shows. */
function edgeOfColumns(order: readonly TabularColumnID[], hidden: readonly TabularColumnID[], ids: readonly TabularColumnID[], last: boolean): number {
  const shown = ids.length === 1 ? ids : ids.filter((id) => !hidden.includes(id))
  let edge = -1
  for (const id of shown.length === 0 ? ids : shown) {
    const at = order.indexOf(id)
    if (at !== -1 && (edge === -1 || (last ? at > edge : at < edge))) edge = at
  }
  return edge
}

function markColumnState(
  state: TabularColumnState,
  columns: readonly TabularColumnDefinition[],
  headers: readonly TabularHeaderNode[],
): CanonicalColumnState {
  const result = Object.freeze({
    order: Object.freeze([...state.order]),
    hidden: Object.freeze([...state.hidden]),
    pinnedStart: Object.freeze([...state.pinnedStart]),
    pinnedEnd: Object.freeze([...state.pinnedEnd]),
  })
  columnDomains.set(result, { columns, headers })
  return result
}

export function validateTabularHeaderProjection(
  state: TabularColumnState,
  headers: readonly TabularHeaderNode[],
): TabularResult<true> {
  if (headers.length === 0) return ok(true)
  const partitions = projectTabularColumnPartitions(state)
  const ordered = [...partitions.start, ...partitions.center, ...partitions.end]
  const indexes = new Map<TabularColumnID, number>()
  for (let index = 0; index < ordered.length; index += 1) indexes.set(ordered[index]!, index)
  const centerStart = partitions.start.length
  const endStart = centerStart + partitions.center.length
  // The pin region of a visible leaf as a bit, so a group's regions are the union of its children's.
  const regionBit = (index: number): number => index < centerStart ? 1 : index < endStart ? 2 : 4
  type Interval = { readonly start: number; readonly end: number; readonly count: number; readonly regions: number }
  const visit = (node: TabularHeaderNode): TabularResult<Interval | null> => {
    if (node.kind === 'column') {
      const index = indexes.get(node.columnID)
      return ok(index === undefined ? null : { start: index, end: index, count: 1, regions: regionBit(index) })
    }
    let start = Number.MAX_SAFE_INTEGER
    let end = -1
    let count = 0
    let regions = 0
    for (const child of node.children) {
      const interval = visit(child)
      if (!interval.ok) return interval
      if (interval.value === null) continue
      start = Math.min(start, interval.value.start)
      end = Math.max(end, interval.value.end)
      count += interval.value.count
      regions |= interval.value.regions
    }
    if (count === 0) return ok(null)
    if (end - start + 1 !== count) {
      return fail('construction', 'invalid-header-node', 'Visible leaves of every header group must form one contiguous projected interval.', {
        headerNodeID: node.id,
        start,
        end,
        visibleLeafCount: count,
      })
    }
    if ((regions & (regions - 1)) !== 0) {
      return fail('construction', 'invalid-header-node', 'A header group cannot straddle pin regions; pin the whole group.', {
        headerNodeID: node.id,
      })
    }
    return ok({ start, end, count, regions })
  }
  for (const header of headers) {
    const interval = visit(header)
    if (!interval.ok) return interval
  }
  return ok(true)
}

export function setTabularColumnVisibility(
  state: TabularColumnState,
  columnID: TabularColumnID,
  visible: boolean,
): TabularColumnState {
  const hidden = new Set(state.hidden)
  if (visible) hidden.delete(columnID)
  else hidden.add(columnID)
  const orderedHidden = state.order.filter((id) => hidden.has(id))
  return orderedHidden.length === state.hidden.length && orderedHidden.every((id, index) => id === state.hidden[index])
    ? state
    : Object.freeze({ ...state, hidden: Object.freeze(orderedHidden) })
}

export function pinTabularColumn(
  state: TabularColumnState,
  columnID: TabularColumnID,
  region: TabularPinRegion,
): TabularColumnState {
  const start = state.pinnedStart.filter((id) => id !== columnID)
  const end = state.pinnedEnd.filter((id) => id !== columnID)
  if (region === 'start') start.push(columnID)
  if (region === 'end') end.push(columnID)
  const pinnedStart = state.order.filter((id) => start.includes(id))
  const pinnedEnd = state.order.filter((id) => end.includes(id))
  if (sameIDs(pinnedStart, state.pinnedStart) && sameIDs(pinnedEnd, state.pinnedEnd)) return state
  return Object.freeze({ ...state, pinnedStart: Object.freeze(pinnedStart), pinnedEnd: Object.freeze(pinnedEnd) })
}

/** Smallest inline size a column resolves to when its definition sets no `minSize`. */
export const TABULAR_MIN_COLUMN_SIZE = 24
/** Inline size a pinned column takes when it has neither a size nor an override, so sticky offsets are known without measuring. */
export const TABULAR_PINNED_COLUMN_SIZE = 120

type ColumnBounds = Pick<TabularColumnDefinition, 'minSize' | 'maxSize'>

/** One size held inside the column's own bounds; a column the model does not know has the default bounds. */
export function clampTabularColumnSize(column: ColumnBounds | undefined, size: number): number {
  const min = column?.minSize ?? TABULAR_MIN_COLUMN_SIZE
  const max = column?.maxSize ?? Number.POSITIVE_INFINITY
  return Math.min(max, Math.max(min, size))
}

/**
 * Resolves the inline size of each column in one pass. An override beats `size` and fixes its column; a
 * column with neither takes its content (null) unless it has `grow`, which then starts at `minSize`.
 * Free space, `available` minus the definite sizes, goes to the growers in proportion to their weights,
 * and a grower that reaches its `maxSize` freezes there so the rest share what is left. Columns without
 * a `maxSize` cost O(C); the M growers with one are ordered by headroom per weight once, O(C + M log M),
 * which is the single pass of the freeze loop.
 */
export function resolveTabularColumnExtents(
  columns: readonly TabularColumnDefinition[],
  overrides: Readonly<Record<TabularColumnID, number>>,
  available: number,
): TabularColumnExtents {
  const count = columns.length
  const extents: (number | null)[] = new Array(count)
  const weights = new Float64Array(count)
  const bases = new Float64Array(count)
  let bounded: number[] | null = null
  let total = 0
  let weight = 0
  for (let index = 0; index < count; index += 1) {
    const column = columns[index]!
    const override = Object.hasOwn(overrides, column.id) ? overrides[column.id] : undefined
    const grow = override === undefined ? column.grow ?? 0 : 0
    const fixed = override ?? column.size
    if (fixed === undefined && grow === 0) {
      extents[index] = null
      continue
    }
    const base = clampTabularColumnSize(column, fixed ?? 0)
    extents[index] = base
    bases[index] = base
    total += base
    if (grow > 0) {
      weights[index] = grow
      weight += grow
      if (column.maxSize !== undefined) (bounded ??= []).push(index)
    }
  }
  const free = Number.isFinite(available) ? available - total : 0
  if (free > 0 && weight > 0) {
    let remaining = free
    let remainingWeight = weight
    let frozen: Uint8Array | null = null
    if (bounded !== null) {
      // Headroom per weight is the level at which a grower stops; ascending order freezes them one by one.
      const headroom = (index: number): number => (columns[index]!.maxSize! - bases[index]!) / weights[index]!
      bounded.sort((left, right) => headroom(left) - headroom(right))
      frozen = new Uint8Array(count)
      for (const index of bounded) {
        const room = columns[index]!.maxSize! - bases[index]!
        if (room * remainingWeight > remaining * weights[index]!) break
        frozen[index] = 1
        extents[index] = columns[index]!.maxSize!
        remaining -= room
        remainingWeight -= weights[index]!
      }
    }
    if (remainingWeight > 0) {
      const share = remaining / remainingWeight
      for (let index = 0; index < count; index += 1) {
        if (weights[index]! > 0 && (frozen === null || frozen[index] === 0)) extents[index] = bases[index]! + share * weights[index]!
      }
    }
    total = 0
    for (let index = 0; index < count; index += 1) total += extents[index] ?? 0
  }
  return Object.freeze({ extents: Object.freeze(extents), total })
}

/**
 * Resolves the inline sizes of a pinned region, which never grows: an override or `size`, held inside
 * the column's bounds. A column with neither takes `TABULAR_PINNED_COLUMN_SIZE` held inside the same
 * bounds, whatever its `grow`, so the sticky offsets are known without measuring and no column is
 * narrower than it declared. Time and allocation: O(P) over the region's P columns.
 */
export function resolveTabularPinnedExtents(
  columns: readonly TabularColumnDefinition[],
  overrides: Readonly<Record<TabularColumnID, number>>,
): TabularColumnExtents {
  const extents: (number | null)[] = new Array(columns.length)
  let total = 0
  for (let index = 0; index < columns.length; index += 1) {
    const column = columns[index]!
    const fixed = Object.hasOwn(overrides, column.id) ? overrides[column.id] : column.size
    const size = clampTabularColumnSize(column, fixed ?? TABULAR_PINNED_COLUMN_SIZE)
    extents[index] = size
    total += size
  }
  return Object.freeze({ extents: Object.freeze(extents), total })
}

/**
 * Sticky offsets of one pinned region from its own edge, in O(P) over its P columns. `edge` says which
 * end of `extents` touches the edge: the first column for 'start', the last for 'end'.
 */
export function getTabularPinOffsets(
  extents: readonly (number | null)[],
  edge: 'start' | 'end',
): TabularPinOffsets {
  const count = extents.length
  const offsets: number[] = new Array(count)
  const sizes: number[] = new Array(count)
  let total = 0
  for (let step = 0; step < count; step += 1) {
    const index = edge === 'start' ? step : count - 1 - step
    const size = extents[index] ?? TABULAR_PINNED_COLUMN_SIZE
    offsets[index] = total
    sizes[index] = size
    total += size
  }
  return Object.freeze({ offsets: Object.freeze(offsets), sizes: Object.freeze(sizes), total })
}

function pinRegionOf(state: TabularColumnState, columnID: TabularColumnID): TabularPinRegion {
  return state.pinnedStart.includes(columnID) ? 'start' : state.pinnedEnd.includes(columnID) ? 'end' : 'center'
}

/**
 * Moves one column within its own pin region. The target is a neighbour in that region, or its first or
 * last place; a target in another region, the column itself or an unknown column fails instead of being
 * clamped. The leading column neither moves nor is a place to move to. The result keeps the identity of the
 * state when nothing moves.
 */
export function moveTabularColumn(
  state: TabularColumnState,
  columnID: TabularColumnID,
  target: TabularColumnMoveTarget,
): TabularResult<TabularColumnState> {
  if (!state.order.includes(columnID)) {
    return fail('transition-rejection', 'invalid-column-move', 'The column to move is not in the column order.', { columnID })
  }
  const leading = leadingColumnOf(state)
  if (columnID === leading) return fail('transition-rejection', 'invalid-column-move', 'The leading column keeps its place.', { columnID })
  const region = pinRegionOf(state, columnID)
  const members = state.order.filter((id) => id !== columnID && id !== leading && pinRegionOf(state, id) === region)
  let anchor: TabularColumnID | undefined
  let after = false
  if (target === 'start') anchor = members[0]
  else if (target === 'end') { anchor = members[members.length - 1]; after = true }
  else if (typeof target === 'object' && target !== null) {
    anchor = target.before ?? target.after
    after = target.after !== undefined
    if (anchor === undefined || !members.includes(anchor)) {
      return fail('transition-rejection', 'invalid-column-move', 'A column moves only next to another column of its own pin region.', { columnID, target: anchor })
    }
  } else return fail('transition-rejection', 'invalid-column-move', 'Column move target is not recognized.', { columnID })
  if (anchor === undefined) return ok(state)
  const rest = state.order.filter((id) => id !== columnID)
  const position = rest.indexOf(anchor) + (after ? 1 : 0)
  const order = [...rest.slice(0, position), columnID, ...rest.slice(position)]
  return order.every((id, index) => id === state.order[index]) ? ok(state) : ok(Object.freeze({ ...state, order: Object.freeze(order) }))
}

/**
 * Turns a person's gesture into a move among visible siblings: the visible columns of the same pin region
 * under the same header group. 'start' and 'end' reach the first and last sibling, 'previous' and 'next'
 * the adjacent one and fail at the edge, so a keyboard move never leaves the group or pins it crosses.
 */
export function resolveTabularColumnMove(
  state: TabularColumnState,
  headers: readonly TabularHeaderNode[],
  columnID: TabularColumnID,
  target: TabularColumnMoveTarget | 'previous' | 'next',
): TabularResult<TabularColumnMoveTarget | null> {
  if (target !== 'previous' && target !== 'next' && target !== 'start' && target !== 'end') return ok(target)
  const parents = new Map<TabularColumnID, string | null>()
  const walk = (nodes: readonly TabularHeaderNode[], parent: string | null): void => {
    for (const node of nodes) {
      if (node.kind === 'column') parents.set(node.columnID, parent)
      else walk(node.children, node.id)
    }
  }
  walk(headers, null)
  const parent = parents.get(columnID) ?? null
  const region = pinRegionOf(state, columnID)
  const hidden = new Set(state.hidden)
  const leading = leadingColumnOf(state)
  const siblings = state.order.filter((id) => id !== leading && !hidden.has(id) && pinRegionOf(state, id) === region && (parents.get(id) ?? null) === parent)
  const index = siblings.indexOf(columnID)
  if (index === -1) return fail('transition-rejection', 'invalid-column-move', 'Only a visible column that does not lead moves by position.', { columnID })
  const anchor = target === 'start' ? siblings[0]! : target === 'end' ? siblings[siblings.length - 1]!
    : siblings[index + (target === 'next' ? 1 : -1)]
  if (anchor === undefined) return fail('transition-rejection', 'invalid-column-move', 'The column is already at that edge of its group.', { columnID, target })
  if (anchor === columnID) return ok(null)
  return ok(target === 'start' || target === 'previous' ? { before: anchor } : { after: anchor })
}

/** Whether `move-column` with these details would be accepted, against the header groups the state was canonicalized with. O(C). */
export function canMoveTabularColumn(
  state: TabularColumnState,
  move: { readonly columnID: TabularColumnID; readonly target: TabularColumnMoveTarget | 'previous' | 'next' },
): boolean {
  const headers = columnDomains.get(state)?.headers ?? []
  const target = resolveTabularColumnMove(state, headers, move.columnID, move.target)
  if (!target.ok) return false
  if (target.value === null) return true
  const moved = moveTabularColumn(state, move.columnID, target.value)
  return moved.ok && validateTabularHeaderProjection(moved.value, headers).ok
}

/** The columns that show, as the start, the scrolling and the end region of the table. In this order they stand from start to end. */
export function projectTabularColumnPartitions(state: TabularColumnState): TabularColumnPartitions {
  const retained = projectedColumnPartitions.get(state)
  if (retained !== undefined) return retained
  const hidden = new Set(state.hidden)
  const start = new Set(state.pinnedStart)
  const end = new Set(state.pinnedEnd)
  const partitions = Object.freeze({
    start: Object.freeze(state.order.filter((id) => !hidden.has(id) && start.has(id))),
    center: Object.freeze(state.order.filter((id) => !hidden.has(id) && !start.has(id) && !end.has(id))),
    end: Object.freeze(state.order.filter((id) => !hidden.has(id) && end.has(id))),
  })
  projectedColumnPartitions.set(state, partitions)
  return partitions
}
