import { createExtentIndex, createUniformExtentIndex, type Extent, type ExtentIndex, type ExtentUpdate } from '../../indexes/extent-index.js'
import { gapExtentLocation } from '../../indexes/extent-metadata.js'
import { extentValue, trackContentExtent } from '../track.js'
import { unwrap } from '@sectile/core/result'

interface Lane {
  readonly extents: ExtentIndex
  /** Ascending card indexes in rank order; null derives rank * count + lane. */
  readonly indexes: ArrayLike<number> | null
}

type Directory =
  | { readonly lane: Lane; readonly maximum: number }
  | { readonly left: Directory | null; readonly right: Directory | null; readonly maximum: number }

interface Assignment {
  readonly lane: number
  readonly rank: number
}

export interface MasonryLanes {
  readonly kind: 'indexed'
  readonly extent: null
  readonly contentMain: number
  /** Lane of each card; null derives index % count. A card's rank is its position in that lane's indexes. */
  readonly assignments: Uint32Array | null
  readonly count: number
  readonly gap: number
  readonly root: Directory | null
  readonly uniform: { readonly longer: Lane; readonly shorter: Lane; readonly remainder: number } | null
  readonly changedLanes: number
  readonly indexedItems?: number
}

export interface LanePlacement {
  readonly index: number
  readonly lane: number
  readonly start: number
  readonly extent: number
}

/** One contiguous card splice. Inserted cards arrive in index order with their numeric extents. */
export interface MasonryLaneSplice {
  readonly start: number
  readonly deleteCount: number
  /** The lane each inserted card keeps; null lets the policy choose after every kept card is counted. */
  readonly lanes: readonly (number | null)[]
  readonly values: readonly number[]
}

/** Returns the lane chooser for one splice from the lane ends (sum of extent + gap) of the kept cards. */
export type MasonryLaneChooser = (ends: number[]) => (extent: number, index: number) => number

// The Masonry domain and its extent index own the card ceiling; a lane is a partition of them.
const laneCeiling = /* @__PURE__ */ Object.freeze({ maxItems: Number.MAX_SAFE_INTEGER })

export function uniformMasonryLanes(size: number, count: number, gap: number, value: number): MasonryLanes {
  const shorter = Math.floor(size / count)
  const remainder = size % count
  const shortLane = uniformLane(shorter, value)
  const longLane = remainder === 0 ? shortLane : uniformLane(shorter + 1, value)
  return {
    kind: 'indexed', extent: null, count, gap, root: null, assignments: null,
    uniform: { longer: longLane, shorter: shortLane, remainder },
    contentMain: trackContentExtent(longLane.extents, gap),
    changedLanes: 0,
  }
}

function uniformLane(size: number, value: number): Lane {
  return { extents: createUniformExtentIndex(size, { kind: 'exact', value }, laneCeiling), indexes: null }
}

export function createMasonryLanes(
  indexes: readonly (readonly number[])[],
  extents: ExtentIndex,
  gap: number,
  modulo: boolean,
): MasonryLanes {
  const assignments = modulo ? null : new Uint32Array(extents.size)
  const leaves = indexes.map((items, lane) => {
    const values = items.map((index) => {
      if (assignments !== null) assignments[index] = lane
      return { kind: 'exact' as const, value: extentValue(extents.extentAt(index)!) }
    })
    return { extents: createExtentIndex(values, laneCeiling), indexes: modulo ? null : items }
  })
  const root = buildDirectory(leaves, gap, 0, leaves.length)
  return {
    kind: 'indexed', extent: null, contentMain: root.maximum, assignments, count: leaves.length,
    gap, root, uniform: null, changedLanes: 0, indexedItems: extents.size,
  }
}

function buildDirectory(lanes: readonly Lane[], gap: number, start: number, end: number): Directory {
  if (end - start === 1) {
    const lane = lanes[start]!
    return { lane, maximum: trackContentExtent(lane.extents, gap) }
  }
  const middle = start + Math.floor((end - start) / 2)
  const left = buildDirectory(lanes, gap, start, middle)
  const right = buildDirectory(lanes, gap, middle, end)
  return { left, right, maximum: Math.max(left.maximum, right.maximum) }
}

function implicitLane(data: MasonryLanes, index: number): Lane {
  const uniform = data.uniform!
  return index < uniform.remainder ? uniform.longer : uniform.shorter
}

function laneAt(data: MasonryLanes, lane: number): Lane {
  let node = data.root
  let start = 0
  let end = data.count
  while (node !== null) {
    if ('lane' in node) return node.lane
    const middle = start + Math.floor((end - start) / 2)
    if (lane < middle) {
      node = node.left
      end = middle
    } else {
      node = node.right
      start = middle
    }
  }
  return implicitLane(data, lane)
}

function assign(data: MasonryLanes, index: number): Assignment {
  const lane = data.assignments?.[index]
  if (lane === undefined) return { lane: index % data.count, rank: Math.floor(index / data.count) }
  return { lane, rank: rankBefore(laneAt(data, lane), data.count, lane, index) }
}

/** Counts the lane's cards whose index is below `index`; for a card of the lane this is its rank. */
function rankBefore(lane: Lane, count: number, laneIndex: number, index: number): number {
  const indexes = lane.indexes
  if (indexes === null) {
    return index <= laneIndex ? 0 : Math.min(lane.extents.size, Math.ceil((index - laneIndex) / count))
  }
  let low = 0
  let high = indexes.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (indexes[middle]! < index) low = middle + 1
    else high = middle
  }
  return low
}

export function masonryLaneAt(data: MasonryLanes, index: number): number {
  return data.assignments?.[index] ?? index % data.count
}

/**
 * Applies one contiguous splice while every kept card keeps its lane and rank order. Only lanes that
 * lose, gain, or shift cards are replaced; their extent indexes are spliced with structural sharing.
 * Card-wide work is limited to typed-array copies of the lane assignments and shifted lane indexes.
 */
export function spliceMasonryLanes(data: MasonryLanes, splice: MasonryLaneSplice, choose: MasonryLaneChooser): MasonryLanes {
  const { count, gap } = data
  const { start, values } = splice
  const end = start + splice.deleteCount
  const delta = values.length - splice.deleteCount
  const ends: number[] = []
  const ranges = Array.from({ length: count }, (_, lane) => {
    const current = laneAt(data, lane)
    const { extents } = current
    const first = rankBefore(current, count, lane, start)
    const last = rankBefore(current, count, lane, end)
    // Removed extents leave the total untouched when the lane loses nothing.
    ends.push(extents.totalExtent - (extents.offsetAt(last)! - extents.offsetAt(first)!) + (extents.size - last + first) * gap)
    return [current, first, last, [] as number[], [] as Extent[]] as const
  })
  const lanes = [...splice.lanes]
  lanes.forEach((lane, offset) => { if (lane !== null) ends[lane]! += values[offset]! + gap })
  const pick = choose(ends)
  lanes.forEach((lane, offset) => {
    const chosen = lanes[offset] = lane ?? pick(values[offset]!, start + offset)
    ranges[chosen]![3].push(start + offset)
    ranges[chosen]![4].push({ kind: 'exact', value: values[offset]! })
  })
  let changedLanes = 0
  let indexedItems = 0
  const next = ranges.map(([current, first, last, indexes, extents], lane): Lane => {
    const size = current.extents.size
    if (first === last && indexes.length === 0 && (delta === 0 || last === size)) return current
    const target = new Uint32Array(size - last + first + indexes.length)
    const copy = (from: number, to: number, offset: number, shift: number): void => {
      for (let rank = from; rank < to; rank += 1) target[offset + rank - from] = (current.indexes?.[rank] ?? rank * count + lane) + shift
    }
    copy(0, first, 0, 0)
    target.set(indexes, first)
    copy(last, size, first + indexes.length, delta)
    changedLanes += 1
    indexedItems += indexes.length + (delta === 0 ? 0 : size - last)
    return { extents: unwrap(current.extents.splice(first, last - first, extents)), indexes: target }
  })
  const previous = data.assignments
    ?? Uint32Array.from({ length: ranges.reduce((total, [current]) => total + current.extents.size, 0) }, (_, index) => index % count)
  const assignments = new Uint32Array(previous.length + delta)
  assignments.set(previous.subarray(0, start))
  assignments.set(lanes as number[], start)
  assignments.set(previous.subarray(end), start + values.length)
  const root = buildDirectory(next, gap, 0, count)
  return { kind: 'indexed', extent: null, contentMain: root.maximum, assignments, count, gap, root, uniform: null, changedLanes, indexedItems }
}

export function updateMasonryLanes(data: MasonryLanes, measurements: ReadonlyMap<number, number>): MasonryLanes {
  const groups = new Map<number, ExtentUpdate[]>()
  for (const [index, value] of measurements) {
    const { lane, rank } = assign(data, index)
    const update = { index: rank, extent: { kind: 'exact' as const, value } }
    const existing = groups.get(lane)
    if (existing === undefined) groups.set(lane, [update])
    else existing.push(update)
  }
  let root = data.root
  for (const [index, updates] of groups) {
    const lane = laneAt(data, index)
    const next = { ...lane, extents: unwrap(lane.extents.update(updates)) }
    root = replaceLane(data, root, next, index, 0, data.count)
  }
  return { ...data, root, contentMain: root?.maximum ?? data.contentMain, changedLanes: groups.size, indexedItems: 0 }
}

function replaceLane(data: MasonryLanes, node: Directory | null, lane: Lane, index: number, start: number, end: number): Directory {
  if (end - start === 1) return { lane, maximum: trackContentExtent(lane.extents, data.gap) }
  const middle = start + Math.floor((end - start) / 2)
  let left = node !== null && 'left' in node ? node.left : null
  let right = node !== null && 'right' in node ? node.right : null
  if (index < middle) left = replaceLane(data, left, lane, index, start, middle)
  else right = replaceLane(data, right, lane, index, middle, end)
  return {
    left, right,
    maximum: Math.max(left?.maximum ?? implicitMaximum(data, start), right?.maximum ?? implicitMaximum(data, middle)),
  }
}

function implicitMaximum(data: MasonryLanes, start: number): number {
  return trackContentExtent(implicitLane(data, start).extents, data.gap)
}

export function indexedMasonryPlacement(data: MasonryLanes, index: number): LanePlacement {
  const { lane, rank } = assign(data, index)
  const { extents } = laneAt(data, lane)
  return {
    index, lane,
    start: extents.offsetAt(rank)! + rank * data.gap,
    extent: extentValue(extents.extentAt(rank)!),
  }
}

export function visitMasonryLane(
  data: MasonryLanes,
  lane: number,
  start: number,
  end: number,
  visit: (placement: LanePlacement, outsideBase: boolean) => boolean,
  prefetch?: { readonly base: { readonly start: number; readonly end: number } | null; readonly maxItems: number },
): boolean {
  const { extents, indexes } = laneAt(data, lane)
  const locate = (extents as ExtentIndex & { [gapExtentLocation](offset: number, gap: number): number | null })[gapExtentLocation]
  const from = start <= 0 ? 0 : locate(start, data.gap) ?? extents.size
  const to = end < 0 ? 0 : Math.min(extents.size, (locate(end, data.gap) ?? extents.size) + 1)
  if (from >= to) return true
  const base = prefetch?.base
  let baseFrom = to
  let baseTo = to
  if (base != null) {
    baseFrom = base.start < 0 ? 0 : locate(base.start, data.gap) ?? extents.size
    baseTo = base.end < 0 ? 0 : Math.min(extents.size, (locate(base.end, data.gap) ?? extents.size) + 1)
  }
  if (prefetch !== undefined) {
    // Index ranges may include an edge track that the exact rectangle test drops.
    if (to - from - Math.max(0, baseTo - baseFrom) > prefetch.maxItems + 2) return false
  }
  let offset = extents.offsetAt(from)! + from * data.gap
  const values = extents.slice(from, to)!
  for (let rank = from; rank < to && offset < end; rank += 1) {
    // Match the ordinary lane's accumulation origin across fractional tracks.
    if (rank === baseFrom && rank !== from) offset = extents.offsetAt(rank)! + rank * data.gap
    const extent = extentValue(values[rank - from]!)
    const outsideBase = prefetch !== undefined && (base == null || rank < baseFrom || rank >= baseTo
      || offset >= base.end || offset + extent <= base.start)
    if ((offset + extent > start || (extent === 0 && offset === start)) && !visit({ index: indexes?.[rank] ?? rank * data.count + lane,
      lane, start: offset, extent }, outsideBase)) return false
    offset += extent + data.gap
  }
  return true
}
