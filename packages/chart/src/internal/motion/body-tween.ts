import {
  CHART_POINT_STRIDE,
  CHART_RECTANGLE_STRIDE,
  type ChartPolylineDraw,
  type ChartProjection,
  type ChartProjectionBatch,
} from '../projection/project.js'
import { LOWER_CAP, LOWER_STROKE, MEDIAN_STROKE, UPPER_CAP, UPPER_STROKE } from '../projection/line-segments.js'
import type { AxisMaps } from './axis-tween.js'
import { getChartFrameDatumID, type ChartFrame, type ChartFrameBatch } from './chart-frame.js'
import { mix } from './easing.js'
import { blendColors, blendValues, copyColor, pickEntries, recolor, type BatchOf, type BatchTween } from './mark-tween.js'
import type { StableID } from '@sectile/core'

/** Candles with their wicks, or boxes with their whiskers: two batches that draw the same marks. */
export interface BodyBatches<Part> {
  readonly body: Part | undefined
  readonly strokes: Part
}

type Strokes = BatchOf<'polyline'> & { readonly draw: ChartPolylineDraw & { readonly roles: Uint8Array } }

interface BodySource {
  readonly body: BatchOf<'rectangle'> | undefined
  readonly strokes: Strokes
}

/*
 * One mark as the numbers that move on their own. Its body lies between two edges, and its strokes hang from them,
 * so the parts stay together at every moment. A candle keeps its open and close apart: when it turns, the body
 * closes at the open and grows on the other side of it.
 */
const LEFT = 0
const WIDTH = 1
const OPEN = 2
const CLOSE = 3
const X = 4
const Y = 5
const LOW = 6
const HIGH = 7
/** From here on two places on X and one on Y for the median and both caps. */
const BARS = 8
const BAR = 3
const MARK = BARS + 3 * BAR
const BAR_ROLES = [MEDIAN_STROKE, LOWER_CAP, UPPER_CAP]
const barOf = (role: number): number => BARS + BAR_ROLES.indexOf(role) * BAR

interface Marks {
  readonly count: number
  readonly values: Float32Array
  /** The row of each mark in the batch of bodies, or -1 where the plot shows none. */
  readonly bodies: Int32Array
  /** The strokes that each mark has, one bit for each role. */
  readonly strokes: Uint8Array
}

const has = (strokes: number, role: number): boolean => (strokes & (1 << role)) !== 0

/** A candle has no strokes but its wicks. A box may show none of its other strokes where the plot cuts them off. */
const holdsCandles = ({ strokes }: BodySource): boolean => strokes.draw.roles.every((role) => role === LOWER_STROKE || role === UPPER_STROKE)

function readMarks({ body, strokes }: BodySource, candles: boolean): Marks {
  const { draw, identityIndices, positions } = strokes
  const count = identityIndices.length
  const values = new Float32Array(count * MARK)
  const bodies = new Int32Array(count).fill(-1)
  const present = new Uint8Array(count)
  const top = new Float32Array(count)
  const bottom = new Float32Array(count)
  let row = 0
  for (let index = 0; index < count; index += 1) {
    const at = index * MARK
    const x = values[at + X] = values[at + LEFT] = positions[index * CHART_POINT_STRIDE]!
    top[index] = bottom[index] = values[at + Y] = positions[index * CHART_POINT_STRIDE + 1]!
    // Both batches keep the order of the marks, and only the bodies leave some out.
    if (!body || body.identityIndices[row] !== identityIndices[index]) continue
    const offset = row * CHART_RECTANGLE_STRIDE
    values[at + LEFT] = body.rectangles[offset] ?? x
    values[at + WIDTH] = body.rectangles[offset + 2]!
    top[index] = body.rectangles[offset + 1]!
    bottom[index] = body.rectangles[offset + 1]! + body.rectangles[offset + 3]!
    bodies[index] = row
    row += 1
  }
  const { endpoints, roles, segments } = draw
  for (let segment = 0; segment < roles.length; segment += 1) {
    const index = endpoints[segment * 2]!
    const role = roles[segment]!
    const x1 = segments[segment * 4]!
    const y1 = segments[segment * 4 + 1]!
    const x2 = segments[segment * 4 + 2]!
    const y2 = segments[segment * 4 + 3]!
    const at = index * MARK
    present[index]! |= 1 << role
    // Without a body in the plot, the strokes still tell where it would end.
    if (role === LOWER_STROKE) {
      values[at + LOW] = Math.max(y1, y2)
      if (bodies[index] === -1) bottom[index] = Math.min(y1, y2)
    } else if (role === UPPER_STROKE) {
      values[at + HIGH] = Math.min(y1, y2)
      if (bodies[index] === -1) top[index] = Math.max(y1, y2)
    } else {
      const bar = at + barOf(role)
      values[bar] = Math.min(x1, x2)
      values[bar + 1] = Math.max(x1, x2)
      values[bar + 2] = y1
    }
  }
  for (let index = 0; index < count; index += 1) {
    const at = index * MARK
    const y = values[at + Y]!
    // The point of a candle is its close. The body of a box never turns.
    const falling = candles && top[index] !== y
    values[at + OPEN] = falling ? top[index]! : bottom[index]!
    values[at + CLOSE] = candles ? y : top[index]!
    const strokesOf = present[index]!
    if (!has(strokesOf, LOWER_STROKE)) values[at + LOW] = bottom[index]!
    if (!has(strokesOf, UPPER_STROKE)) values[at + HIGH] = top[index]!
    // A stroke that is not there starts as a point where it will hang.
    for (const role of BAR_ROLES) {
      if (has(strokesOf, role)) continue
      const bar = at + barOf(role)
      values[bar] = values[bar + 1] = values[at + X]!
      values[bar + 2] = role === MEDIAN_STROKE ? y : values[at + (role === LOWER_CAP ? LOW : HIGH)]!
    }
  }
  return { count, values, bodies, strokes: present }
}

/** Puts a mark where another picture of its axes shows it. */
function carryMark(source: Float32Array, target: Float32Array, at: number, { x, y }: AxisMaps): void {
  const [left, width] = x.span(source[at + LEFT]!, source[at + WIDTH]!)
  target[at + LEFT] = left
  target[at + WIDTH] = width
  target[at + X] = x.at(source[at + X]!)
  for (const place of [OPEN, CLOSE, Y, LOW, HIGH]) target[at + place] = y.at(source[at + place]!)
  for (let bar = at + BARS; bar < at + MARK; bar += BAR) {
    const [start, size] = x.span(source[bar]!, source[bar + 1]! - source[bar]!)
    target[bar] = start
    target[bar + 1] = start + size
    target[bar + 2] = y.at(source[bar + 2]!)
  }
}

interface MarkMotion {
  readonly identityIndices: Uint32Array
  readonly from: Float32Array
  readonly to: Float32Array
  /** The marks that have a body, in order. */
  readonly bodies: readonly number[]
  readonly strokes: Uint8Array
  /** How opaque each mark is at first, where some are not yet whole, and in the end. */
  readonly opacity: { readonly from: Float32Array; readonly to: Float32Array } | undefined
  readonly colors: { readonly from: Uint8Array | undefined; readonly to: Uint8Array | undefined }
  readonly bodyColors: { readonly from: Uint8Array | undefined; readonly to: Uint8Array | undefined }
}

/** Draws the moving marks. Each call writes the same arrays again. */
function drawMarks({ body, strokes }: BodySource, motion: MarkMotion): BodyBatches<BatchTween> {
  const { bodies, from, identityIndices, opacity, to } = motion
  const value = (mark: number, place: number, progress: number): number => mix(from[mark * MARK + place]!, to[mark * MARK + place]!, progress)
  const markOpacity = opacity && blendValues(opacity.from, opacity.to)
  const bodyOpacity = opacity && blendValues(select(opacity.from, bodies), select(opacity.to, bodies))
  const rises = (values: Float32Array, mark: number): boolean => values[mark * MARK + CLOSE]! <= values[mark * MARK + OPEN]!
  const turning = new Map(bodies.filter((mark) => rises(from, mark) !== rises(to, mark)).map((mark) => [mark, rises(from, mark)]))
  const turningBodies = new Map(bodies.flatMap((mark, row) => turning.has(mark) ? [[row, rises(from, mark)] as const] : []))

  const rectangles = new Float32Array(bodies.length * CHART_RECTANGLE_STRIDE)
  const bodyFrame = body && { ...body, rectangles, identityIndices: Uint32Array.from(bodies, (mark) => identityIndices[mark]!),
    ...(motion.bodyColors.to ? { colors: motion.bodyColors.to } : {}), ...(turningBodies.size ? { turning: turningBodies } : {}) }
  const drawBodies = bodyFrame && recolor((progress) => {
    for (let row = 0; row < bodies.length; row += 1) {
      const mark = bodies[row]!
      const open = value(mark, OPEN, progress)
      const close = value(mark, CLOSE, progress)
      const offset = row * CHART_RECTANGLE_STRIDE
      rectangles[offset] = value(mark, LEFT, progress)
      rectangles[offset + 1] = Math.min(open, close)
      rectangles[offset + 2] = value(mark, WIDTH, progress)
      rectangles[offset + 3] = Math.abs(open - close)
      if (turningBodies.has(row)) turningBodies.set(row, close <= open)
    }
    return bodyOpacity ? { ...bodyFrame, markOpacity: bodyOpacity(progress) } : bodyFrame
  }, motion.bodyColors.from, motion.bodyColors.to)

  const owners: number[] = []
  const parts: number[] = []
  for (let mark = 0; mark < motion.strokes.length; mark += 1) {
    for (let role = MEDIAN_STROKE; role <= UPPER_CAP; role += 1) {
      if (!has(motion.strokes[mark]!, role)) continue
      owners.push(mark)
      parts.push(role)
    }
  }
  const positions = new Float32Array(identityIndices.length * CHART_POINT_STRIDE)
  const segments = new Float32Array(owners.length * 4)
  const colors = pickColors(motion.colors.to, owners)
  const draw = { segments, endpoints: Uint32Array.from({ length: owners.length * 2 }, (_, index) => owners[index >> 1]!), roles: Uint8Array.from(parts),
    ...(colors ? { colors } : {}) }
  const drawColors = blendColors(pickColors(motion.colors.from, owners), colors)
  const strokeFrame = { ...strokes, positions, identityIndices, draw, ...(motion.colors.to ? { colors: motion.colors.to } : {}),
    ...(turning.size ? { turning } : {}) }
  const drawStrokes = recolor((progress) => {
    for (let mark = 0; mark < identityIndices.length; mark += 1) {
      positions[mark * CHART_POINT_STRIDE] = value(mark, X, progress)
      positions[mark * CHART_POINT_STRIDE + 1] = value(mark, Y, progress)
      if (turning.has(mark)) turning.set(mark, value(mark, CLOSE, progress) <= value(mark, OPEN, progress))
    }
    for (let row = 0; row < owners.length; row += 1) {
      const mark = owners[row]!
      const role = parts[row]!
      const offset = row * 4
      if (role === LOWER_STROKE || role === UPPER_STROKE) {
        const open = value(mark, OPEN, progress)
        const close = value(mark, CLOSE, progress)
        segments[offset] = segments[offset + 2] = value(mark, X, progress)
        segments[offset + 1] = value(mark, role === LOWER_STROKE ? LOW : HIGH, progress)
        segments[offset + 3] = role === LOWER_STROKE ? Math.max(open, close) : Math.min(open, close)
        continue
      }
      const bar = barOf(role)
      segments[offset] = value(mark, bar, progress)
      segments[offset + 2] = value(mark, bar + 1, progress)
      segments[offset + 1] = segments[offset + 3] = value(mark, bar + 2, progress)
    }
    return {
      ...strokeFrame,
      ...(drawColors ? { draw: { ...draw, colors: drawColors(progress) } } : {}),
      ...(markOpacity ? { markOpacity: markOpacity(progress) } : {}),
    }
  }, motion.colors.from, motion.colors.to)
  return { body: drawBodies, strokes: drawStrokes }
}

function select(values: Float32Array, rows: readonly number[]): Float32Array {
  return Float32Array.from(rows, (row) => values[row]!)
}

function pickColors(colors: Uint8Array | undefined, rows: readonly number[]): Uint8Array | undefined {
  if (!colors) return undefined
  const output = new Uint8Array(rows.length * 4)
  for (const [row, origin] of rows.entries()) copyColor(output, row, colors, origin)
  return output
}

/** The parts of the candles or boxes whose strokes a batch holds. */
export function bodyBatches<Batch extends ChartFrameBatch>(strokes: Batch, batches: readonly Batch[]): BodyBatches<Batch> | undefined {
  if (strokes.type !== 'polyline' || !strokes.draw?.roles) return undefined
  const body = batches.find((batch) => batch.type === 'rectangle' && batch.layerIndex === strokes.layerIndex && !batch.departing)
  return { body, strokes }
}

/**
 * Moves candles and boxes as one mark each. What joins comes along with its axes, and what leaves goes with them.
 * Marks that leave are drawn by batches of their own.
 */
export function tweenBodies(
  previous: { readonly frame: ChartFrame; readonly batches: BodyBatches<ChartFrameBatch> | undefined },
  next: { readonly frame: ChartProjection; readonly batches: BodyBatches<ChartProjectionBatch> },
  axes: { readonly enter: AxisMaps; readonly leave: AxisMaps },
): { readonly staying: BodyBatches<BatchTween>; readonly leaving: BodyBatches<BatchTween> | undefined } {
  const source = next.batches as BodySource
  const old = previous.batches as BodySource | undefined
  const candles = holdsCandles(source) && (!old || holdsCandles(old))
  const after = readMarks(source, candles)
  const before = old && readMarks(old, candles)
  const rows = new Map<StableID | undefined, number>()
  if (old) for (const index of old.strokes.identityIndices.keys()) rows.set(getChartFrameDatumID(previous.frame, old.strokes, index), index)

  const from = after.values.slice()
  const to = after.values
  const strokes = after.strokes.slice()
  const bodies: number[] = []
  const opacity = new Float32Array(after.count).fill(1)
  const colors = source.strokes.colors
  const priorColors = colors?.slice()
  const bodyRows: (readonly [own: number, prior: number])[] = []
  for (let mark = 0; mark < after.count; mark += 1) {
    const at = mark * MARK
    const id = next.frame.identities[source.strokes.identityIndices[mark]!]
    const known = rows.get(id)
    const own = after.bodies[mark]!
    if (known === undefined || !before || !old) {
      carryMark(to, from, at, axes.enter)
      opacity[mark] = 0
      if (own !== -1) {
        bodies.push(mark)
        bodyRows.push([own, -1])
      }
      continue
    }
    rows.delete(id)
    from.set(before.values.subarray(known * MARK, (known + 1) * MARK), at)
    strokes[mark]! |= before.strokes[known]!
    opacity[mark] = old.strokes.markOpacity?.[known] ?? 1
    if (priorColors && old.strokes.colors) copyColor(priorColors, mark, old.strokes.colors, known)
    const prior = before.bodies[known]!
    if (own === -1 && prior === -1) continue
    // A body outside the plot is a line at its edge, as wide as the one that can be seen.
    if (own === -1 || prior === -1) {
      const [missing, seen] = own === -1 ? [to, from] : [from, to]
      missing[at + WIDTH] = seen[at + WIDTH]!
      missing[at + LEFT] = missing[at + X]! - seen[at + WIDTH]! / 2
    }
    bodies.push(mark)
    bodyRows.push([own, prior])
  }
  const bodyColors = source.body?.colors && new Uint8Array(bodies.length * 4)
  const priorBodyColors = bodyColors && new Uint8Array(bodies.length * 4)
  if (bodyColors && priorBodyColors && source.body?.colors) {
    for (const [row, [own, prior]] of bodyRows.entries()) {
      copyColor(bodyColors, row, source.body.colors, Math.max(own, 0))
      if (prior === -1 || !old?.body?.colors) copyColor(priorBodyColors, row, source.body.colors, Math.max(own, 0))
      else copyColor(priorBodyColors, row, old.body.colors, prior)
    }
  }
  const staying = drawMarks(source, {
    identityIndices: source.strokes.identityIndices, from, to, bodies, strokes,
    opacity: opacity.every((share) => share === 1) ? undefined : { from: opacity, to: new Float32Array(after.count).fill(1) },
    colors: { from: priorColors, to: colors },
    bodyColors: { from: priorBodyColors, to: bodyColors },
  })
  return { staying, leaving: old && before && rows.size ? leaveMarks(old, before, { rows: [...rows.values()], leave: axes.leave }) : undefined }
}

function leaveMarks(old: BodySource, before: Marks, { rows, leave }: { readonly rows: readonly number[]; readonly leave: AxisMaps }): BodyBatches<BatchTween> {
  const from = new Float32Array(rows.length * MARK)
  const to = new Float32Array(from.length)
  for (const [row, mark] of rows.entries()) {
    from.set(before.values.subarray(mark * MARK, (mark + 1) * MARK), row * MARK)
    carryMark(from, to, row * MARK, leave)
  }
  const colors = pickColors(old.strokes.colors, rows)
  const bodies = [...rows.keys()].filter((row) => before.bodies[rows[row]!] !== -1)
  const bodyRows = bodies.map((row) => before.bodies[rows[row]!]!)
  const bodyColors = pickColors(old.body?.colors, bodyRows)
  const share = old.strokes.markOpacity && select(old.strokes.markOpacity, rows)
  // A mark that leaves in the middle of a turn keeps the direction it has.
  const source = {
    body: old.body && bodies.length ? { ...old.body, turning: pickEntries(old.body.turning, bodyRows) } : undefined,
    strokes: { ...old.strokes, turning: pickEntries(old.strokes.turning, rows) },
  }
  return drawMarks(source, {
    identityIndices: Uint32Array.from(rows, (mark) => old.strokes.identityIndices[mark]!), from, to, bodies,
    strokes: Uint8Array.from(rows, (mark) => before.strokes[mark]!),
    opacity: share && { from: share, to: share },
    colors: { from: colors, to: colors },
    bodyColors: { from: bodyColors, to: bodyColors },
  })
}
