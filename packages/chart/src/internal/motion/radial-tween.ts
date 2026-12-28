import type { ChartProjection, ChartProjectionBatch } from '../projection/project.js'
import {
  DRAWN_ONLY_INDEX,
  retainMark,
  type ChartFrame,
  type ChartFrameBatch,
  type ChartFrameRadialGuideLayout,
  type ChartFrameRetainedMark,
  type ChartFrameSpoke,
} from './chart-frame.js'
import { mix } from './easing.js'
import { blendColors, type BatchTween } from './mark-tween.js'

/** A leaving spoke fainter than this share of the strongest one is dropped. */
const FAINTEST_SPOKE = 0.02

type Rows = readonly [before: number | undefined, after: number | undefined]

/** Where a spoke ends, in lengths of the radius. A missing one ends on the line between the ends of its neighbors. */
interface SpokeEnd {
  readonly x: number
  readonly y: number
  readonly opacity: number
  readonly between?: { readonly first: number; readonly second: number; readonly share: number }
}

/** A spoke of one of two pictures or of both, with its place among the spokes of each. */
interface SpokeMove {
  readonly spoke: ChartFrameSpoke
  readonly rows: Rows
  readonly ends: readonly [before: SpokeEnd, after: SpokeEnd]
}

export interface RadialTween {
  readonly guides: (progress: number) => ChartFrameRadialGuideLayout
  /**
   * Moves the line or the area of a series with the spokes it lies on. Without `before` the series joins, and without
   * `after` it leaves and keeps its values. Undefined where the spokes tell nothing about the batch.
   */
  readonly series: (before: ChartFrameBatch | undefined, after: ChartProjectionBatch | undefined) => BatchTween | undefined
}

/** Moves the spokes, the rings and the series of a radial chart as one. */
export function tweenRadial(previous: ChartFrame, next: ChartProjection): RadialTween | undefined {
  const before = previous.radialGuides
  const after = next.radialGuides
  if (before === undefined || after === undefined) return undefined
  const ticks = tweenTicks(before.ticks, after.ticks)
  const size = (progress: number): Pick<ChartFrameRadialGuideLayout, 'center' | 'radius'> => ({
    center: { x: mix(before.center.x, after.center.x, progress), y: mix(before.center.y, after.center.y, progress) },
    radius: mix(before.radius, after.radius, progress),
  })
  const moves = matchSpokes(before.spokes, after.spokes)
  return {
    guides: (progress) => ({
      ...size(progress),
      spokes: moves.map(({ spoke: { id, label }, ends: [from, to] }) => {
        const opacity = mix(from.opacity, to.opacity, progress)
        return { id, label, x: mix(from.x, to.x, progress), y: mix(from.y, to.y, progress), ...(opacity === 1 ? {} : { opacity }) }
      }),
      ticks: ticks(progress),
    }),
    series(old, latest) {
      if (old && latest && old.type !== latest.type) return undefined
      const from = old && readRatios(old, before)
      const to = latest && readRatios(latest, after)
      if ((old && !from) || (latest && !to)) return undefined
      const start = from && spreadRatios(from, moves, 0)
      const end = to && spreadRatios(to, moves, 1)
      const ratios = start ?? end
      return ratios && drawSeries(previous, old, latest, { moves, start: ratios, end: end ?? ratios, size })
    },
  }
}

/**
 * Both sets of spokes in one round. Spokes that stay in the same order move. One that moves past others leaves its old
 * place and joins at the new one, since the rings could not stay whole otherwise.
 */
function matchSpokes(before: readonly ChartFrameSpoke[], after: readonly ChartFrameSpoke[]): readonly SpokeMove[] {
  const places = new Map(after.map(({ id }, index) => [id, index]))
  const staying = longestRun(before.map(({ id }) => places.get(id)))
  // Interrupted motions pass their leaving spokes on, until they lie on the line between their neighbors.
  const faintest = before.reduce((strongest, { opacity = 1 }) => Math.max(strongest, opacity), 0) * FAINTEST_SPOKE
  const round: Rows[] = []
  let left: number[] = []
  let used = 0
  /** Adds what lies between two spokes that stay, in the order of the angles on both sides. */
  const fill = (place: number): void => {
    const joined = place - used
    for (const [turn, index] of left.entries()) {
      for (; used < place && (joined - place + used + 1) / (joined + 1) < (turn + 1) / (left.length + 1); used += 1) round.push([undefined, used])
      round.push([index, undefined])
    }
    for (; used < place; used += 1) round.push([undefined, used])
    left = []
  }
  for (const [index, { id, opacity = 1 }] of before.entries()) {
    if (!staying.has(index)) {
      if (opacity >= faintest) left.push(index)
      continue
    }
    const place = places.get(id)!
    fill(place)
    round.push([index, place])
    used = place + 1
  }
  fill(after.length)
  const from = spokeEnds(before, round, 0)
  const to = spokeEnds(after, round, 1)
  return round.map((rows, index) => ({
    spoke: rows[1] === undefined ? before[rows[0]!]! : after[rows[1]]!, rows, ends: [from[index]!, to[index]!],
  }))
}

/** The rows of the longest run whose places rise. */
function longestRun(places: readonly (number | undefined)[]): ReadonlySet<number> {
  const lengths: number[] = []
  const links: (number | undefined)[] = []
  let last: number | undefined
  for (const [index, place] of places.entries()) {
    lengths[index] = place === undefined ? 0 : 1
    if (place === undefined) continue
    for (let earlier = 0; earlier < index; earlier += 1) {
      if ((places[earlier] ?? place) >= place || lengths[earlier]! < lengths[index]!) continue
      lengths[index] = lengths[earlier]! + 1
      links[index] = earlier
    }
    if (last === undefined || lengths[index]! > lengths[last]!) last = index
  }
  const run = new Set<number>()
  for (; last !== undefined; last = links[last]) run.add(last)
  return run
}

function spokeEnds(spokes: readonly ChartFrameSpoke[], round: readonly Rows[], side: 0 | 1): readonly SpokeEnd[] {
  const known = round.flatMap((rows, index) => rows[side] === undefined ? [] : [index])
  const ends: SpokeEnd[] = []
  known.forEach((place, turn) => {
    const following = known[(turn + 1) % known.length]!
    const first = round[place]![side]!
    const second = round[following]![side]!
    const { x, y, opacity = 1 } = spokes[first]!
    const neighbor = spokes[second]!
    ends[place] = { x, y, opacity }
    const steps = (following - place + round.length) % round.length || round.length
    for (let step = 1; step < steps; step += 1) {
      const share = step / steps
      ends[(place + step) % round.length] = { x: mix(x, neighbor.x, share), y: mix(y, neighbor.y, share), opacity: 0, between: { first, second, share } }
    }
  })
  return ends
}

/** The values of a series as shares of the radius, one for each spoke of its picture. */
function readRatios(batch: ChartProjectionBatch, { center, radius, spokes }: ChartFrameRadialGuideLayout): Float64Array | undefined {
  if (!(batch.type === 'polyline' || batch.type === 'polygon') || batch.hit !== 'radial' || radius <= 0) return undefined
  // An area is a fan of triangles around the center, and the second corner of each lies on its spoke.
  const [first, stride] = batch.type === 'polygon' ? [2, 6] : [0, 2]
  if (batch.positions.length !== spokes.length * stride) return undefined
  return Float64Array.from(spokes, ({ x, y }, index) => {
    const offset = first + index * stride
    const length = x * x + y * y
    return length === 0 ? 0 : ((batch.positions[offset]! - center.x) * x + (batch.positions[offset + 1]! - center.y) * y) / (radius * length)
  })
}

/** Gives a missing spoke the value at which the line of the series between its neighbors crosses it. */
function spreadRatios(ratios: Float64Array, moves: readonly SpokeMove[], side: 0 | 1): Float64Array {
  return Float64Array.from(moves, ({ rows, ends }) => {
    const row = rows[side]
    if (row !== undefined) return ratios[row]!
    const { first, second, share } = ends[side].between!
    const across = mix(ratios[second]!, ratios[first]!, share)
    return across === 0 ? 0 : ratios[first]! * ratios[second]! / across
  })
}

function drawSeries(previous: ChartFrame, before: ChartFrameBatch | undefined, after: ChartProjectionBatch | undefined, path: {
  readonly moves: readonly SpokeMove[]
  readonly start: Float64Array
  readonly end: Float64Array
  readonly size: (progress: number) => Pick<ChartFrameRadialGuideLayout, 'center' | 'radius'>
}): BatchTween | undefined {
  const { moves, start, end, size } = path
  const base: ChartFrameBatch | undefined = after ?? before
  if (base?.type !== 'polyline' && base?.type !== 'polygon') return undefined
  const count = moves.length
  const identityIndices = new Uint32Array(count).fill(DRAWN_ONLY_INDEX)
  const retained = new Map<number, ChartFrameRetainedMark>()
  for (const [index, { rows: [old, latest] }] of moves.entries()) {
    if (after && latest !== undefined) identityIndices[index] = after.identityIndices[latest]!
    else if (before && old !== undefined) {
      if (!after) identityIndices[index] = before.identityIndices[old]!
      const mark = after || before.retained?.has(old) ? retainMark(previous, before, old) : undefined
      if (mark) retained.set(index, mark)
    }
  }
  const vertices = new Float32Array(count * 2)
  const write = (progress: number): ChartFrameRadialGuideLayout['center'] => {
    const { center, radius } = size(progress)
    for (const [index, { ends: [from, to] }] of moves.entries()) {
      const length = mix(start[index]!, end[index]!, progress) * radius
      vertices[index * 2] = center.x + length * mix(from.x, to.x, progress)
      vertices[index * 2 + 1] = center.y + length * mix(from.y, to.y, progress)
    }
    return center
  }
  // A series has one color, however many vertices it has.
  const paint = (batch: ChartProjectionBatch | undefined): Uint8Array | undefined => batch?.colors
    && Uint8Array.from({ length: (base.type === 'polygon' ? 1 : count) * 4 }, (_, index) => batch.colors![index % 4]!)
  const colors = paint(base)
  const blend = blendColors(paint(before), colors)
  const marks = { ...(colors ? { colors } : {}), identityIndices, retained: retained.size ? retained : undefined }

  if (base.type === 'polygon') {
    const positions = new Float32Array(count * 6)
    const batch = {
      ...base, ...marks, positions,
      triangles: Uint32Array.from({ length: count * 3 }, (_, index) => index),
      otherIdentityIndices: Uint32Array.from(identityIndices, (_, index) => identityIndices[(index + 1) % count]!),
    }
    return (progress) => {
      const { x, y } = write(progress)
      for (let index = 0; index < count; index += 1) {
        const following = (index + 1) % count
        positions.set([x, y, vertices[index * 2]!, vertices[index * 2 + 1]!, vertices[following * 2]!, vertices[following * 2 + 1]!], index * 6)
      }
      return blend ? { ...batch, colors: blend(progress) } : batch
    }
  }
  const segments = new Float32Array(count * 4)
  const endpoints = Uint32Array.from({ length: count * 2 }, (_, index) => ((index >>> 1) + (index & 1)) % count)
  const draw = { ...base.draw, segments, endpoints, ...(colors ? { colors } : {}) }
  const batch = { ...base, ...marks, positions: vertices, offsets: Uint32Array.of(0, count), draw }
  return (progress) => {
    write(progress)
    for (let index = 0; index < count; index += 1) {
      const following = (index + 1) % count
      segments.set([vertices[index * 2]!, vertices[index * 2 + 1]!, vertices[following * 2]!, vertices[following * 2 + 1]!], index * 4)
    }
    if (!blend) return batch
    const shade = blend(progress)
    return { ...batch, colors: shade, draw: { ...draw, colors: shade } }
  }
}

type RadialTicks = ChartFrameRadialGuideLayout['ticks']

/** Rings stand at values of one scale, and move along with the values of the series. */
function tweenTicks(before: RadialTicks, after: RadialTicks): (progress: number) => RadialTicks {
  const oldTicks = new Map(before.map((tick) => [tick.value, tick]))
  const values = new Set(after.map(({ value }) => value))
  const placeBefore = tickPlace(before)
  const placeAfter = tickPlace(after)
  const moves = [
    ...after.map(({ value, position }) => {
      const old = oldTicks.get(value)
      return { value, from: old?.position ?? placeBefore(value) ?? position, to: position, opacityFrom: old ? old.opacity ?? 1 : 0, opacityTo: 1 }
    }),
    ...before.filter(({ value }) => !values.has(value)).map(({ value, position, opacity = 1 }) =>
      ({ value, from: position, to: placeAfter(value) ?? position, opacityFrom: opacity, opacityTo: 0 })),
  ].sort((first, second) => first.value - second.value)
  return (progress) => moves.map(({ value, from, to, opacityFrom, opacityTo }) => {
    const opacity = mix(opacityFrom, opacityTo, progress)
    return { value, position: mix(from, to, progress), ...(opacity === 1 ? {} : { opacity }), ...(opacityTo ? {} : { leaving: true as const }) }
  })
}

function tickPlace(ticks: RadialTicks): (value: number) => number | undefined {
  const first = ticks[0]
  const last = ticks[ticks.length - 1]
  if (first === undefined || last === undefined || first.value === last.value) return () => undefined
  const slope = (last.position - first.position) / (last.value - first.value)
  return (value) => first.position + (value - first.value) * slope
}
