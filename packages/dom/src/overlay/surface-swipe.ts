/** Swipe to close for one surface at a viewport edge, as the drawer and an edge placement use it. */
import type { Result } from '@sectile/core/result'
import { createSwipeGesture, type SwipeGesture, type SwipeSide, type SwipeThresholds } from './swipe-gesture.js'

export interface SurfaceSwipeOptions {
  readonly surface: HTMLElement
  readonly handle: HTMLElement | undefined
  readonly painted: readonly HTMLElement[]
  readonly side: () => SwipeSide
  readonly thresholds: () => SwipeThresholds
  readonly open: () => boolean
  /** False while a press must not move the surface. */
  readonly swipeable: () => boolean
  /** Asks to close; false means refused at once. */
  readonly dismiss: (event: PointerEvent) => boolean
}

export function createSurfaceSwipe(options: SurfaceSwipeOptions): SwipeGesture {
  const { surface, handle, painted } = options
  return createSwipeGesture({
    // A handle outside the surface receives its own presses.
    targets: handle === undefined || surface.contains(handle) ? [surface] : [handle, surface],
    find: () => options.swipeable() ? { surface, handle, painted, side: options.side() } : undefined,
    thresholds: options.thresholds,
    protectSelection: true,
    dismiss: (_surface, event) => options.dismiss(event),
    open: options.open,
  })
}

export function resolveSwipeThresholds(distance = 80, velocity = 0.5): Result<SwipeThresholds> {
  if (!Number.isFinite(distance) || distance < 0) return { ok: false, error: { class: 'construction', code: 'invalid-swipe-threshold', message: 'Swipe threshold must be a finite non-negative number.' } }
  if (!Number.isFinite(velocity) || velocity < 0) return { ok: false, error: { class: 'construction', code: 'invalid-swipe-velocity-threshold', message: 'Swipe velocity threshold must be a finite non-negative number.' } }
  return { ok: true, value: Object.freeze({ distance, velocity }) }
}
