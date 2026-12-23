/** Swipe to close for one surface at a viewport edge, as the drawer and an edge placement use it. */
import { rectContainsPoint } from '@sectile/core/geometry'
import type { Result } from '@sectile/core/result'
import { gestureParent } from '../interaction/gesture.js'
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
    // A mouse or pen press on text keeps selecting it.
    selecting: (root, press) => root.ownerDocument.getSelection()?.isCollapsed === false
      || (press !== undefined && protectsTextSelection(press, root)),
    dismiss: (_surface, event) => options.dismiss(event),
    open: options.open,
  })
}

export function resolveSwipeThresholds(distance = 80, velocity = 0.5): Result<SwipeThresholds> {
  if (!Number.isFinite(distance) || distance < 0) return { ok: false, error: { class: 'construction', code: 'invalid-swipe-threshold', message: 'Swipe threshold must be a finite non-negative number.' } }
  if (!Number.isFinite(velocity) || velocity < 0) return { ok: false, error: { class: 'construction', code: 'invalid-swipe-velocity-threshold', message: 'Swipe velocity threshold must be a finite non-negative number.' } }
  return { ok: true, value: Object.freeze({ distance, velocity }) }
}

/** Yield actual text hits before a mouse/pen drag can suppress native selection. */
function protectsTextSelection(event: PointerEvent, root: HTMLElement): boolean {
  if (event.pointerType === 'touch') return false
  const document = root.ownerDocument
  let node: Node | undefined, offset = 0, range: Range | undefined
  if (typeof document.caretPositionFromPoint === 'function') {
    let shadowRoots: ShadowRoot[] | undefined
    for (const candidate of event.composedPath()) {
      if ((candidate as Node).nodeType === 11 && 'host' in candidate) (shadowRoots ??= []).push(candidate as ShadowRoot)
    }
    const caret = document.caretPositionFromPoint(event.clientX, event.clientY, shadowRoots === undefined ? undefined : { shadowRoots })
    node = caret?.offsetNode; offset = caret?.offset ?? 0
  } else if (typeof document.caretRangeFromPoint === 'function') {
    range = document.caretRangeFromPoint(event.clientX, event.clientY) ?? undefined
    node = range?.startContainer; offset = range?.startOffset ?? 0
  }
  if (node?.nodeType !== 3) return false
  const text = node as Text
  let owned = false, selection: string | undefined
  for (let element: Element | null = text.assignedSlot ?? text.parentElement; element !== null; element = gestureParent(element)) {
    if (selection === undefined) {
      const value = document.defaultView?.getComputedStyle(element).userSelect
      if (value && value !== 'auto') selection = value
    }
    if (element === root) { owned = true; break }
  }
  if (!owned || selection === 'none') return false
  range ??= document.createRange()
  const point = { x: event.clientX, y: event.clientY }
  for (let index = Math.max(0, offset - 1); index < Math.min(text.length, offset + 1); index++) {
    range.setStart(text, index); range.setEnd(text, index + 1)
    for (const rect of range.getClientRects()) {
      if (rect.width > 0 && rect.height > 0 && rectContainsPoint(rect, point)) return true
    }
  }
  return false
}
