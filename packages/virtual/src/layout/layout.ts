import type { StableID } from '@sectile/core'
import {
  ZERO_INSETS,
  ZERO_POINT,
  pointDelta,
  rectanglesIntersect,
  tryCreateInsets,
  tryCreateRect,
  type Insets,
  type Point,
  type Rect,
  type Size,
} from '@sectile/core/geometry'
import type { VirtualResult } from '../error.js'

export type VirtualPoint = Point
export type VirtualSize = Size
export type VirtualRect = Rect
export type VirtualInsets = Insets
export interface VirtualMeasurementShrink {
  readonly previous: number
  readonly measured: number
}
export interface VirtualMeasurementRepair {
  readonly x?: VirtualMeasurementShrink
  readonly y?: VirtualMeasurementShrink
}
export interface VirtualIndexedView<T> {
  /** Constant-time cardinality. */
  readonly size: number
  /** Indexed lookup; O(log n) worst-case across Virtual representations. */
  at(index: number): T | undefined
  /** Lazy full traversal in O(n) time without snapshot allocation. */
  iterate(): IterableIterator<T>
  /** Full traversal in O(n) time without snapshot allocation. */
  forEach(callback: (value: T, index: number) => void): void
  /** Explicit immutable snapshot materialization in O(n) time and output space. */
  toArray(): readonly T[]
}
export interface VirtualQueryInput {
  readonly viewport: VirtualRect
  readonly overscan?: number | Partial<VirtualInsets>
  /** Speculative expansion. If it exceeds the item budget, use the ordinary bounds. */
  readonly prefetch?: { readonly overscan: Partial<VirtualInsets>; readonly maxItems: number }
  /** Recent contraction samples for a bounded render window repair. */
  readonly measurementRepair?: VirtualMeasurementRepair
}
export interface VirtualPlacement<ID extends StableID = StableID> { readonly id: ID; readonly index: number; readonly rect: VirtualRect; readonly visible: boolean; readonly zIndex?: number }
export interface VirtualAnchor<ID extends StableID = StableID> { readonly id: ID; readonly viewportOffset: VirtualPoint }
export interface VirtualLayoutPlan<ID extends StableID = StableID> {
  readonly generation: number
  readonly contentSize: VirtualSize
  readonly viewport: VirtualRect
  readonly renderBounds: VirtualRect
  readonly placements: readonly VirtualPlacement<ID>[]
  readonly anchor: VirtualAnchor<ID> | null
}
export interface VirtualMeasurementBatch<Measurement, ID extends StableID = StableID> { readonly generation: number; readonly measurements: readonly Measurement[]; readonly anchor?: VirtualAnchor<ID> | null }
export interface VirtualMutationInput<Mutation, ID extends StableID = StableID> { readonly mutation: Mutation; readonly anchor?: VirtualAnchor<ID> | null }
export interface VirtualLayoutMutation<State> {
  readonly state: State
  readonly scrollDelta: VirtualPoint
  readonly measurementRepair?: VirtualMeasurementRepair
  /** The anchor `scrollDelta` was measured against when a patch replaced the given anchor: the surviving entry and its own offset in the viewport (null when no entry survives physically above the replaced slot, entries below may survive, or when the anchor is not in the previous layout); omitted when the given anchor stayed. */
  readonly anchor?: VirtualAnchor | null
}
export type VirtualScrollAlignment = 'start' | 'center' | 'end' | 'nearest'

export interface VirtualLayoutStrategy<State, ID extends StableID, Measurement, Mutation> {
  readonly kind: string
  /** The strategy accepts a speculative window and enforces its output budget. */
  readonly supportsPrefetch?: true
  tryQuery(state: State, input: VirtualQueryInput): VirtualResult<VirtualLayoutPlan<ID>>
  /** Resolve the same anchor as an ordinary viewport query without producing a plan. */
  tryAnchor?(state: State, viewport: VirtualRect): VirtualResult<VirtualAnchor<ID> | null>
  tryMeasure(state: State, batch: VirtualMeasurementBatch<Measurement, ID>): VirtualResult<VirtualLayoutMutation<State>>
  tryMutate(state: State, input: VirtualMutationInput<Mutation, ID>): VirtualResult<VirtualLayoutMutation<State>>
  tryScrollTarget(state: State, id: ID, viewport: VirtualRect, alignment?: VirtualScrollAlignment): VirtualResult<VirtualPoint>
}

export { ZERO_INSETS, ZERO_POINT, pointDelta }

/**
 * Whether an entry, or a group of them, has a place in the bounds. Bounds without extent, as those of a viewport that
 * lies outside the surface, show nothing. An entry without extent is there on the edge of the bounds too.
 */
export function placedIn(rect: VirtualRect, bounds: VirtualRect): boolean {
  return bounds.width > 0 && bounds.height > 0 && rectanglesIntersect(rect, bounds)
}

interface NormalizedQuery {
  readonly viewport: VirtualRect
  readonly overscan: VirtualInsets
  readonly renderBounds: VirtualRect
  readonly prefetch?: { readonly baseBounds: VirtualRect; readonly maxItems: number }
}

export function normalizeQuery(input: VirtualQueryInput): VirtualResult<NormalizedQuery> {
  const viewportResult = tryCreateRect(input.viewport)
  if (!viewportResult.ok) return invalidGeometry('Viewport coordinates must be finite and extents must be finite and non-negative.', input.viewport)
  const viewport = viewportResult.value
  const overscan = normalizeInsets(input.overscan)
  if (overscan === null) return invalidGeometry('Overscan must contain finite non-negative extents.', input.overscan)
  const base = expandViewport(viewport, overscan)
  if (!base.ok) return base
  if (input.prefetch === undefined) {
    return { ok: true, value: Object.freeze({ viewport, overscan, renderBounds: base.value }) }
  }
  if (input.prefetch === null || typeof input.prefetch !== 'object') {
    return invalidGeometry('Prefetch requires a geometry and item budget object.', input.prefetch)
  }
  const { maxItems, overscan: extra } = input.prefetch
  const requested = normalizeInsets(extra)
  if (requested === null || !Number.isSafeInteger(maxItems) || maxItems < 0) {
    return invalidGeometry('Prefetch requires finite non-negative overscan and an item budget.', input.prefetch)
  }
  const expanded = expandViewport(viewport, {
    top: Math.max(overscan.top, requested.top), right: Math.max(overscan.right, requested.right),
    bottom: Math.max(overscan.bottom, requested.bottom), left: Math.max(overscan.left, requested.left),
  })
  return expanded.ok ? { ok: true, value: Object.freeze({ viewport, overscan, renderBounds: expanded.value,
    prefetch: Object.freeze({ baseBounds: base.value, maxItems }) }) } : expanded
}

function expandViewport(viewport: VirtualRect, overscan: VirtualInsets): VirtualResult<VirtualRect> {
  const renderLeft = Math.max(0, viewport.x - overscan.left)
  const renderTop = Math.max(0, viewport.y - overscan.top)
  const renderRight = Math.max(0, viewport.x + viewport.width + overscan.right)
  const renderBottom = Math.max(0, viewport.y + viewport.height + overscan.bottom)
  const renderBounds = tryCreateRect({
    x: renderLeft,
    y: renderTop,
    width: Math.max(0, renderRight - renderLeft),
    height: Math.max(0, renderBottom - renderTop),
  })
  if (!renderBounds.ok) return invalidGeometry('Overscan expansion must produce finite non-negative render bounds.', { viewport, overscan })
  return renderBounds
}

export function anchorForPlan<ID extends StableID>(viewport: VirtualRect, placements: readonly VirtualPlacement<ID>[]): VirtualAnchor<ID> | null {
  let anchor: VirtualPlacement<ID> | null = null
  for (const placement of placements) {
    if (!placement.visible) continue
    if (anchor === null || placement.rect.y < anchor.rect.y || (placement.rect.y === anchor.rect.y && placement.rect.x < anchor.rect.x)) anchor = placement
  }
  return anchor === null ? null : Object.freeze({ id: anchor.id, viewportOffset: Object.freeze({ x: anchor.rect.x - viewport.x, y: anchor.rect.y - viewport.y }) })
}

/** The viewport a scroll target is measured from, once the viewport and the alignment are known to be ones. */
export function scrollTargetViewport(viewport: VirtualRect, alignment: VirtualScrollAlignment): VirtualResult<VirtualRect> {
  if (alignment !== 'start' && alignment !== 'center' && alignment !== 'end' && alignment !== 'nearest') {
    return { ok: false, error: { class: 'transition-rejection', code: 'virtual-layout-scroll-target-invalid', message: 'A scroll alignment is start, center, end or nearest.', details: { alignment } } }
  }
  const normalized = normalizeQuery({ viewport })
  return normalized.ok ? { ok: true, value: normalized.value.viewport } : normalized
}

export function alignedScrollOffset(itemStart: number, itemExtent: number, viewportStart: number, viewportExtent: number, contentExtent: number, alignment: VirtualScrollAlignment): number {
  const itemEnd = itemStart + itemExtent
  const viewportEnd = viewportStart + viewportExtent
  let target: number
  if (alignment === 'start') target = itemStart
  else if (alignment === 'center') target = itemStart - (viewportExtent - itemExtent) / 2
  else if (alignment === 'end') target = itemEnd - viewportExtent
  else if (itemStart < viewportStart) target = itemStart
  else if (itemEnd > viewportEnd) target = itemEnd - viewportExtent
  else target = viewportStart
  return Math.min(Math.max(0, target), Math.max(0, contentExtent - viewportExtent))
}

function normalizeInsets(value: number | Partial<VirtualInsets> | undefined): VirtualInsets | null {
  if (value === undefined) return ZERO_INSETS
  const result = tryCreateInsets(value)
  return result.ok ? result.value : null
}

function invalidGeometry<T>(message: string, value: unknown): VirtualResult<T> {
  return { ok: false, error: { class: 'construction', code: 'virtual-layout-geometry-invalid', message, details: { value } } }
}
