import { unwrap } from '../result.js'
import type { Result } from '../shared.js'
import { fail, ok } from '../internal/kernel/foundation.js'
import {
  alignRect,
  clampRect,
  insetRect,
  rectanglesIntersect,
  rectOverflow,
  tryCreateInsets,
  tryCreateRect,
  tryCreateSize,
  type Insets,
  type Point,
  type Rect,
  type RectAlign,
  type RectOverflow,
  type RectSide,
  type Size,
} from './geometry.js'

export interface AnchoredLayoutOptions {
  readonly side?: RectSide
  readonly align?: RectAlign
  readonly offset?: number
  readonly padding?: number | Partial<Insets>
  readonly flip?: boolean
  readonly shift?: boolean
  readonly arrow?: Size | null
  readonly arrowPadding?: number
}

export interface AnchoredLayoutInput extends AnchoredLayoutOptions {
  readonly reference: Rect
  readonly floating: Size
  readonly boundary: Rect
}

export interface AnchoredArrowLayout extends Point { readonly centerOffset: number }

export interface AnchoredLayout {
  readonly rect: Rect
  readonly side: RectSide
  readonly align: RectAlign
  readonly overflow: RectOverflow
  readonly availableSize: Size
  readonly arrow: AnchoredArrowLayout | null
  readonly referenceHidden: boolean
  readonly candidateCount: number
}

export const MAX_ANCHORED_LAYOUT_CANDIDATES = 4

export function solveAnchoredLayout(input: AnchoredLayoutInput): AnchoredLayout {
  return unwrap(trySolveAnchoredLayout(input))
}

export function trySolveAnchoredLayout(input: AnchoredLayoutInput): Result<AnchoredLayout> {
  if (input === null || typeof input !== 'object') return invalid('Anchored layout input must be an object.', input)
  const referenceResult = tryCreateRect(input.reference)
  if (!referenceResult.ok) return referenceResult
  const floatingResult = tryCreateSize(input.floating)
  if (!floatingResult.ok) return floatingResult
  const boundaryResult = tryCreateRect(input.boundary)
  if (!boundaryResult.ok) return boundaryResult
  const side = input.side ?? 'bottom'
  const align = input.align ?? 'center'
  if (!SIDES.includes(side) || !ALIGNS.includes(align)) return invalid('Anchored side or alignment is invalid.', { side, align })
  const offset = input.offset ?? 0
  const arrowPadding = input.arrowPadding ?? 0
  if (!Number.isFinite(offset) || !nonNegative(arrowPadding)) return invalid('Anchored offsets must be finite and arrowPadding non-negative.', { offset, arrowPadding })
  const padding = tryCreateInsets(input.padding)
  if (!padding.ok) return padding
  let arrow: Size | null = null
  if (input.arrow !== null && input.arrow !== undefined) {
    const checked = tryCreateSize(input.arrow)
    if (!checked.ok) return checked
    arrow = checked.value
  }
  const reference = referenceResult.value
  const floating = floatingResult.value
  const boundary = boundaryResult.value
  const inner = insetRect(boundary, padding.value)
  const shift = input.shift !== false
  const candidateLimit = input.flip === false ? 1 : MAX_ANCHORED_LAYOUT_CANDIDATES
  let bestSide = side
  let bestOverflow = Number.POSITIVE_INFINITY
  for (let candidate = 0; candidate < candidateLimit; candidate += 1) {
    const candidateSide = candidateSideAt(side, candidate)
    const vertical = isVertical(candidateSide)
    const { edge, room } = roomBeside(reference, inner, candidateSide, offset)
    const extent = vertical ? floating.height : floating.width
    // The room is the size that this function answers, so a popup of just that size has to fit.
    const main = excess(extent - room) + excess(candidateSide === 'top' ? edge - inner.y - inner.height
      : candidateSide === 'left' ? edge - inner.x - inner.width
        : (vertical ? inner.y : inner.x) - edge)
    const cross = vertical
      ? crossExcess(alignedStart(reference.x, reference.width, floating.width, align), floating.width, inner.x, inner.width)
      : crossExcess(alignedStart(reference.y, reference.height, floating.height, align), floating.height, inner.y, inner.height)
    // Shift repairs the cross axis, so the preferred side and then its opposite only need to fit along their own axis.
    const settled = shift && candidate < 2 && main === 0
    if (settled || main + cross < bestOverflow) {
      bestOverflow = main + cross
      bestSide = candidateSide
    }
    if (settled) break
  }
  if (!Number.isFinite(bestOverflow)) return invalid('The place of an anchored layout must be finite.', input)
  const aligned = alignRect(reference, floating, bestSide, align, offset)
  const rect = shift ? shiftRect(aligned, inner, bestSide) : aligned
  return ok(Object.freeze({
    rect,
    side: bestSide,
    align,
    overflow: rectOverflow(rect, inner),
    availableSize: available(reference, inner, { side: bestSide, align, offset }, shift),
    arrow: arrow === null ? null : arrowLayout(reference, rect, bestSide, arrow, arrowPadding),
    referenceHidden: !rectanglesIntersect(reference, boundary),
    candidateCount: candidateLimit,
  }))
}

/**
 * How far a popup may reach over the boundary and still count as inside. Sums of fractions differ in their last digit, and
 * a browser keeps places in parts of 1/64 px, so a popup that takes all the room it was told of can be a little larger.
 */
const FIT_TOLERANCE = 0.02

interface AnchoredPlacement {
  readonly side: RectSide
  readonly align: RectAlign
  readonly offset: number
}

function isVertical(side: RectSide): boolean { return side === 'top' || side === 'bottom' }
function excess(value: number): number { return value <= FIT_TOLERANCE ? 0 : value }
function crossExcess(start: number, extent: number, innerStart: number, innerExtent: number): number {
  return excess(innerStart - start) + excess(start + extent - innerStart - innerExtent)
}

/** The edge of the popup beside the reference, and how much of the boundary is left on that side of it. */
function roomBeside(reference: Rect, inner: Rect, side: RectSide, offset: number): { readonly edge: number; readonly room: number } {
  if (side === 'top') { const edge = reference.y - offset; return { edge, room: edge - inner.y } }
  if (side === 'left') { const edge = reference.x - offset; return { edge, room: edge - inner.x } }
  if (side === 'bottom') { const edge = reference.y + reference.height + offset; return { edge, room: inner.y + inner.height - edge } }
  const edge = reference.x + reference.width + offset
  return { edge, room: inner.x + inner.width - edge }
}

function alignedStart(start: number, extent: number, size: number, align: RectAlign): number {
  return align === 'start' ? start : align === 'end' ? start + extent - size : start + (extent - size) / 2
}

/** Moves the popup along the reference until it is inside. One that is larger than the boundary starts where that does. */
function shiftRect(rect: Rect, inner: Rect, side: RectSide): Rect {
  const { x, y } = clampRect(rect, inner)
  return Object.freeze(isVertical(side) ? { ...rect, x } : { ...rect, y })
}

const SIDES: readonly RectSide[] = ['top', 'right', 'bottom', 'left']
const ALIGNS: readonly RectAlign[] = ['start', 'center', 'end']

function candidateSideAt(preferred: RectSide, candidate: number): RectSide {
  const preferredIndex = SIDES.indexOf(preferred)
  if (candidate === 0) return preferred
  if (candidate === 1) return SIDES[(preferredIndex + 2) % 4] as RectSide
  if (candidate === 2) return SIDES[(preferredIndex + 1) % 4] as RectSide
  return SIDES[(preferredIndex + 3) % 4] as RectSide
}

/** The largest popup that stays inside the boundary on this side. Without shift it has to grow from where it is aligned. */
function available(reference: Rect, inner: Rect, { side, align, offset }: AnchoredPlacement, shift: boolean): Size {
  const { room } = roomBeside(reference, inner, side, offset)
  const vertical = isVertical(side)
  const width = vertical
    ? shift ? inner.width : alignedRoom(reference.x, reference.width, align, inner.x, inner.width)
    : room
  const height = vertical
    ? room
    : shift ? inner.height : alignedRoom(reference.y, reference.height, align, inner.y, inner.height)
  return Object.freeze({ width: limit(width, inner.width), height: limit(height, inner.height) })
}

function alignedRoom(start: number, extent: number, align: RectAlign, innerStart: number, innerExtent: number): number {
  const innerEnd = innerStart + innerExtent, center = start + extent / 2
  return align === 'start' ? innerEnd - start
    : align === 'end' ? start + extent - innerStart
      : 2 * Math.min(center - innerStart, innerEnd - center)
}

function limit(value: number, maximum: number): number { return Math.max(0, Math.min(value, maximum)) }

function arrowLayout(reference: Rect, floating: Rect, side: RectSide, arrow: Size, padding: number): AnchoredArrowLayout {
  const vertical = isVertical(side)
  const ideal = vertical
    ? reference.x + reference.width / 2 - floating.x - arrow.width / 2
    : reference.y + reference.height / 2 - floating.y - arrow.height / 2
  // A popup that is too short for the padding at both ends keeps the arrow in its middle.
  const free = Math.max(0, vertical ? floating.width - arrow.width : floating.height - arrow.height)
  const kept = Math.min(padding, free / 2)
  const along = Math.min(Math.max(ideal, kept), free - kept)
  const across = side === 'top' ? floating.height - arrow.height / 2 : side === 'bottom' ? -arrow.height / 2
    : side === 'left' ? floating.width - arrow.width / 2 : -arrow.width / 2
  return Object.freeze({ x: vertical ? along : across, y: vertical ? across : along, centerOffset: ideal - along })
}

function nonNegative(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value) && value >= 0 }
function invalid<T>(message: string, value: unknown): Result<T> { return fail('construction', 'invalid-geometry', message, { value }) }
