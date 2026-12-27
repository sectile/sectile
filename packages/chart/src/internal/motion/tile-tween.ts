import { CHART_RECTANGLE_STRIDE, type ChartProjection } from '../projection/project.js'
import { getChartFrameDatumID, type ChartFrame } from './chart-frame.js'
import { mix } from './easing.js'
import { blendValues, departingMarks, type BatchOf } from './mark-tween.js'
import type { PartsTween } from './share-tween.js'
import type { StableID } from '@sectile/core'

const NONE = -1

/** The tiles of one picture. A tile names the one that holds it, and itself in the other picture, by index. */
interface Tiles {
  readonly rectangles: Float32Array
  readonly holders: readonly number[]
  readonly others: readonly number[]
  /** The tiles inside each tile, and inside none of them by `NONE`. */
  readonly groups: ReadonlyMap<number, readonly number[]>
}

/**
 * Moves the tiles of a treemap that only one of two pictures has. The tiles in one group divide a row between them, so
 * one that leaves narrows to where the tile before it ends, and one that joins opens where the tile after it starts.
 */
export function tweenTiles(
  previous: ChartFrame,
  shown: {
    readonly batch: BatchOf<'rectangle'> | undefined
    /** Tiles that an interrupted motion has not closed yet, the earliest first. */
    readonly closing: readonly BatchOf<'rectangle'>[]
  },
  next: ChartProjection,
  after: BatchOf<'rectangle'>,
): PartsTween {
  const before = shown.batch
  const batches = [...shown.closing, ...(before ? [before] : [])]
  const rows = new Map<StableID | undefined, number>()
  after.identityIndices.forEach((identity, row) => rows.set(next.identities[identity], row))

  // Each batch knows its tiles by identity. A tile whose group stayed when it left finds that group in a later batch.
  const known = batches.map((): Map<StableID | undefined, number> => new Map())
  let count = 0
  const others: number[] = []
  const origins = Array.from(after.identityIndices, () => NONE)
  for (const [order, batch] of batches.entries()) {
    for (let index = 0; index < batch.identityIndices.length; index += 1, count += 1) {
      const id = getChartFrameDatumID(previous, batch, index)
      known[order]!.set(id, count)
      const row = batch === before ? rows.get(id) ?? NONE : NONE
      others.push(row)
      if (row !== NONE) origins[row] = count
    }
  }
  const holders = batches.flatMap((batch, order) => Array.from(batch.identityIndices, (identity, index) => {
    const holder = batch.holders?.[index] ?? identity
    if (holder === identity) return NONE
    const id = (batch.departing?.identities ?? previous.identities)[holder]
    for (let later = order; later < known.length; later += 1) {
      const place = known[later]!.get(id)
      if (place !== undefined) return place
    }
    return NONE
  }))
  const rectangles = new Float32Array(count * CHART_RECTANGLE_STRIDE)
  let offset = 0
  for (const batch of batches) {
    rectangles.set(batch.rectangles, offset)
    offset += batch.rectangles.length
  }
  const slots = new Map<number, number>()
  after.identityIndices.forEach((identity, row) => slots.set(identity, row))
  const from = groupTiles(rectangles, holders, others)
  const to = groupTiles(after.rectangles, Array.from(after.identityIndices, (identity, row) => {
    const holder = after.holders?.[row] ?? identity
    return holder === identity ? NONE : slots.get(holder) ?? NONE
  }), origins)

  const closed = foldTiles(from, to, 'start')
  const left = before && departingMarks(previous, before, next, after)
  const own = count - (before?.identityIndices.length ?? 0)
  const gone = others.flatMap((row, index) => index >= own && row === NONE ? [...tileAt(closed, index)] : [])
  let first = 0
  const close = (batch: BatchOf<'rectangle'>, end: Float32Array): PartsTween['leaving'][number] => {
    const values = blendValues(batch.rectangles.slice(), end)
    const opacity = batch.batchOpacity ?? 1
    return { batch, tween: (progress) => ({ ...batch, rectangles: values(progress), batchOpacity: mix(opacity, 0, progress) }) }
  }
  return {
    opening: foldTiles(to, from, 'end'),
    leaving: [
      ...shown.closing.map((batch) => close(batch, closed.slice(first, first += batch.rectangles.length))),
      ...(left?.type === 'rectangle' ? [close(left, Float32Array.from(gone))] : []),
    ],
  }
}

function tileAt(rectangles: Float32Array, index: number): Float32Array {
  return rectangles.subarray(index * CHART_RECTANGLE_STRIDE, (index + 1) * CHART_RECTANGLE_STRIDE)
}

function groupTiles(rectangles: Float32Array, holders: readonly number[], others: readonly number[]): Tiles {
  const groups = new Map<number, number[]>()
  holders.forEach((holder, index) => {
    const group = groups.get(holder)
    if (group) group.push(index)
    else groups.set(holder, [index])
  })
  return { rectangles, holders, others, groups }
}

/** The space that the tiles of one group divide, as x, y, right and bottom. */
function spaceOf({ rectangles }: Tiles, group: readonly number[]): readonly [number, number, number, number] {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const index of group) {
    const [x, y, width, height] = tileAt(rectangles, index) as unknown as readonly [number, number, number, number]
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x + width)
    bottom = Math.max(bottom, y + height)
  }
  return [left, top, right, bottom]
}

/** What each tile is in the other picture. One that is missing there has no width, at the `towards` side of its place. */
function foldTiles(here: Tiles, there: Tiles, towards: 'start' | 'end'): Float32Array {
  const folded = here.rectangles.slice()
  // A treemap divides its plot from left to right, the tiles there from top to bottom, and so on.
  const open: { readonly holder: number; readonly axis: 0 | 1 }[] = [{ holder: NONE, axis: 0 }]
  for (let place = open.pop(); place; place = open.pop()) {
    const { holder, axis } = place
    const group = here.groups.get(holder)
    if (!group) continue
    for (const index of group) open.push({ holder: index, axis: axis ? 0 : 1 })
    const other = holder === NONE ? NONE : here.others[holder]!
    const row = holder === NONE || other !== NONE ? there.groups.get(other) : undefined
    if (!row) {
      // Without this group in the other picture, its tiles keep their places inside the one that holds them.
      if (holder !== NONE) for (const index of group) follow(tileAt(folded, index), tileAt(here.rectangles, holder), tileAt(folded, holder))
      continue
    }
    const space = spaceOf(there, row)
    let edge = space[towards === 'start' ? axis : axis + 2]!
    // A tile without a width lies before the one that starts at the same place.
    const start = (index: number): number => Math.round(here.rectangles[index * CHART_RECTANGLE_STRIDE + axis]! * 100)
    const size = (index: number): number => here.rectangles[index * CHART_RECTANGLE_STRIDE + axis + 2]!
    const order = [...group].sort((first, second) => start(first) - start(second) || size(first) - size(second))
    if (towards === 'end') order.reverse()
    for (const index of order) {
      const tile = tileAt(folded, index)
      const target = here.others[index]!
      if (target === NONE) {
        tile.set([space[0], space[1], space[2] - space[0], space[3] - space[1]])
        tile[axis] = edge
        tile[axis + 2] = 0
        continue
      }
      tile.set(tileAt(there.rectangles, target))
      // A tile that comes from another group is no neighbor there.
      if (there.holders[target] === other) edge = tile[axis]! + (towards === 'start' ? tile[axis + 2]! : 0)
    }
  }
  return folded
}

/** Puts a tile where it lies in its holder after that has moved. */
function follow(tile: Float32Array, from: Float32Array, to: Float32Array): void {
  for (const axis of [0, 1]) {
    const scale = from[axis + 2]! > 0 ? to[axis + 2]! / from[axis + 2]! : 0
    tile[axis] = to[axis]! + (tile[axis]! - from[axis]!) * scale
    tile[axis + 2]! *= scale
  }
}
