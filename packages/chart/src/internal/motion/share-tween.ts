import { CHART_ARC_STRIDE, type ChartProjection } from '../projection/project.js'
import { getChartFrameDatumID, type ChartFrame, type ChartFrameBatch } from './chart-frame.js'
import { blendValues, departingMarks, type BatchOf, type BatchTween } from './mark-tween.js'
import type { StableID } from '@sectile/core'

const INNER = 2
const OUTER = 3
const START = 4
const END = 5

/** The numbers of one slice in a picture, and in the other picture if it has the slice too. */
interface Slice { readonly here: Float32Array; readonly there: Float32Array | undefined }

/** The parts of a whole that only one of two pictures has. */
export interface PartsTween {
  /** Where each part of the next picture starts, if it was not on screen. */
  readonly opening: Float32Array
  readonly leaving: readonly { readonly batch: ChartFrameBatch; readonly tween: BatchTween }[]
}

/**
 * Moves the shares of a whole that only one of two pictures has. A slice that leaves narrows to where the slice before
 * it ends, and one that joins opens where the slice after it starts, so every ring stays closed on the way. In a chart
 * of several rings the slices of a ring fill those of the ring inside it, and open and close within them.
 */
export function tweenShares(
  previous: ChartFrame,
  shown: {
    readonly batch: BatchOf<'arc'> | undefined
    /** Slices that an interrupted motion has not closed yet. */
    readonly closing: readonly BatchOf<'arc'>[]
  },
  next: ChartProjection,
  after: BatchOf<'arc'>,
): PartsTween {
  const rows = new Map<StableID | undefined, number>()
  after.identityIndices.forEach((identity, row) => rows.set(next.identities[identity], row))
  const origins: (Float32Array | undefined)[] = []
  const slices: Slice[] = []
  const before = shown.batch
  before?.identityIndices.forEach((_, index) => {
    const row = rows.get(getChartFrameDatumID(previous, before, index))
    if (row === undefined) return
    const here = sliceAt(before.arcs, index)
    origins[row] = here
    slices.push({ here, there: sliceAt(after.arcs, row) })
  })
  const left = before && departingMarks(previous, before, next, after)
  const batches = [...shown.closing, ...(left?.type === 'arc' ? [left] : [])]
  let first = slices.length * CHART_ARC_STRIDE
  for (const { arcs } of batches) {
    for (let index = 0; index * CHART_ARC_STRIDE < arcs.length; index += 1) slices.push({ here: sliceAt(arcs, index), there: undefined })
  }

  const targets = Array.from(after.identityIndices, (_, row) => sliceAt(after.arcs, row))
  const closed = foldSlices(slices, targets, 'start')
  return {
    opening: foldSlices(targets.map((here, row) => ({ here, there: origins[row] })), slices.map(({ here }) => here), 'end'),
    leaving: batches.map((batch) => {
      const arcs = blendValues(batch.arcs.slice(), closed.slice(first, first += batch.arcs.length))
      return { batch, tween: (progress) => ({ ...batch, arcs: arcs(progress) }) }
    }),
  }
}

function sliceAt(arcs: Float32Array, index: number): Float32Array {
  return arcs.subarray(index * CHART_ARC_STRIDE, (index + 1) * CHART_ARC_STRIDE)
}

function innermost(slices: readonly Float32Array[]): Float32Array | undefined {
  return slices.reduce<Float32Array | undefined>((first, slice) => first === undefined || slice[INNER]! < first[INNER]! ? slice : first, undefined)
}

/** What each slice is in the other picture. One that is missing there has no width, at the `towards` side of its place. */
function foldSlices(slices: readonly Slice[], there: readonly Float32Array[], towards: 'start' | 'end'): Float32Array {
  const [near, far, direction] = towards === 'start' ? [START, END, 1] as const : [END, START, -1] as const
  const folded = new Float32Array(slices.length * CHART_ARC_STRIDE)
  const ground = innermost(slices.map(({ here }) => here))
  if (ground === undefined) return folded
  const base = innermost(there) ?? ground
  const width = ground[OUTER]! - ground[INNER]!
  const scale = width > 0 ? (base[OUTER]! - base[INNER]!) / width : 1
  // Without another picture the whole opens from its start.
  const whole = there.length
    ? there.reduce((edge, slice) => direction * (slice[near]! - edge) < 0 ? slice[near]! : edge, there[0]![near]!)
    : slices.reduce((edge, { here }) => Math.min(edge, here[START]!), Infinity)
  // The slices of an inner ring come before those that fill them.
  const order = slices.map(({ here }, index) => ({
    index,
    ring: width > 0 ? Math.round((here[INNER]! - ground[INNER]!) / width) : 0,
    near: Math.round(here[near]! * 1e5) * direction,
    far: here[far]! * direction,
  })).sort((first, second) => first.near - second.near || first.ring - second.ring || first.far - second.far)
  // The edge that the next slice of each ring touches. A ring outside the last one begins where that one does.
  const edges = [whole]
  for (const { index, ring } of order) {
    const { here, there: other } = slices[index]!
    while (edges.length <= ring) edges.push(edges[edges.length - 1]!)
    const edge = edges[ring]!
    edges.length = ring
    if (other) {
      folded.set(other, index * CHART_ARC_STRIDE)
      edges.push(other[far]!, other[near]!)
      continue
    }
    edges.push(edge)
    const place = (radius: number): number => base[INNER]! + (radius - ground[INNER]!) * scale
    folded.set([base[0]!, base[1]!, place(here[INNER]!), place(here[OUTER]!), edge, edge], index * CHART_ARC_STRIDE)
  }
  return folded
}
