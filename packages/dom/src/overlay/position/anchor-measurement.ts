/**
 * Whether an anchor can be seen: some part of it is inside the layout viewport and its clipping ancestors, and it is
 * rendered. Pinch zoom and the on-screen keyboard move only the visual viewport and do not count.
 */
import type { Rect } from '@sectile/core/geometry'
import { gestureParent as parentElement } from '../../interaction/gesture.js'

export type AnchorVisibility = 'visible' | 'hidden' | 'removed'

export interface ReferenceClip {
  readonly element: Element
  readonly x: boolean
  readonly y: boolean
}

/** The ancestors that clip the reference. One that its containing block chain escapes does not. */
export function discoverReferenceClips(reference: Element, view: Window): readonly ReferenceClip[] {
  const clips: ReferenceClip[] = []
  const document = reference.ownerDocument
  let position = view.getComputedStyle(reference).position
  for (let current = parentElement(reference); current !== null && current !== document.documentElement; current = parentElement(current)) {
    const style = view.getComputedStyle(current)
    const top = inTopLayer(current)
    const contains = position === 'fixed' ? establishesFixedContainingBlock(style)
      : position !== 'absolute' || style.position !== '' && style.position !== 'static' || establishesFixedContainingBlock(style)
    if (contains) {
      position = style.position
      if (style.display !== 'contents' && style.display !== 'inline' && !overflowPropagates(current, view)) {
        const painted = /\b(paint|content|strict)\b/u.test(style.contain ?? '')
        const x = painted || clipsOverflow(style.overflowX || style.overflow)
        const y = painted || clipsOverflow(style.overflowY || style.overflow)
        if (x || y) clips.push({ element: current, x, y })
      }
    }
    // The top layer is placed against the viewport, whatever contains it in the tree.
    if (top) break
  }
  return Object.freeze(clips)
}

export interface AnchorMeasurement {
  readonly visibility: AnchorVisibility
  /** Layout and style reads this measurement made. */
  readonly reads: number
}

/** `rect` is the reference's own box when the caller has already read it. */
export function measureAnchorVisibility(reference: Element, clips: readonly ReferenceClip[], rect: Rect | undefined): AnchorMeasurement {
  if (!reference.isConnected) return { visibility: 'removed', reads: 0 }
  const document = reference.ownerDocument
  const { visibility } = document.defaultView!.getComputedStyle(reference)
  if (visibility === 'hidden' || visibility === 'collapse') return { visibility: 'hidden', reads: 1 }
  if (reference.getClientRects().length === 0) return { visibility: 'hidden', reads: 2 }
  let reads = 3
  let box = rect
  if (box === undefined) {
    const bounds = reference.getBoundingClientRect()
    box = { x: bounds.left, y: bounds.top, width: bounds.width, height: bounds.height }
    reads += 1
  }
  const viewport = document.documentElement
  let left = Math.max(box.x, 0), right = Math.min(box.x + box.width, viewport.clientWidth)
  let top = Math.max(box.y, 0), bottom = Math.min(box.y + box.height, viewport.clientHeight)
  for (const clip of clips) {
    if (!overlaps(left, right, box.width) || !overlaps(top, bottom, box.height)) break
    const bounds = clip.element.getBoundingClientRect()
    reads += 1
    if (clip.x) { left = Math.max(left, bounds.left); right = Math.min(right, bounds.left + bounds.width) }
    if (clip.y) { top = Math.max(top, bounds.top); bottom = Math.min(bottom, bounds.top + bounds.height) }
  }
  return { visibility: overlaps(left, right, box.width) && overlaps(top, bottom, box.height) ? 'visible' : 'hidden', reads }
}

/** An anchor without extent on an axis, such as a point, is visible anywhere inside the bounds, edges included. */
function overlaps(start: number, end: number, extent: number): boolean {
  return extent > 0 ? end > start : end >= start
}

function clipsOverflow(value: string | undefined): boolean {
  return value === 'auto' || value === 'scroll' || value === 'overlay' || value === 'hidden' || value === 'clip'
}

/** The viewport takes the overflow of the root element, or the body's when the root declares none; the element itself then does not clip. */
export function overflowPropagates(element: Element, view: Window): boolean {
  const document = element.ownerDocument
  return element === document.documentElement || (element === document.body && bodyOverflowPropagates(document, view))
}

function bodyOverflowPropagates(document: Document, view: Window): boolean {
  const style = view.getComputedStyle(document.documentElement)
  return !clipsOverflow(style.overflow) && !clipsOverflow(style.overflowX) && !clipsOverflow(style.overflowY)
}

// A shown popover or modal dialog is placed against the viewport, independent of every DOM ancestor.
function inTopLayer(element: Element): boolean {
  try {
    return element.matches(':popover-open, :modal')
  } catch {
    // Engines without these selectors have no top layer.
    return false
  }
}

export function establishesFixedContainingBlock(style: CSSStyleDeclaration): boolean {
  return !initialStyle(style.transform, 'none') || !initialStyle(style.translate, 'none')
    || !initialStyle(style.rotate, 'none') || !initialStyle(style.scale, 'none')
    || !initialStyle(style.perspective, 'none') || !initialStyle(style.filter, 'none')
    || !initialStyle(style.backdropFilter, 'none') || /\b(layout|paint|content|strict)\b/u.test(style.contain)
    || style.contentVisibility === 'auto' || /\b(transform|translate|rotate|scale|perspective|filter|backdrop-filter|contain)\b/u.test(style.willChange)
}

export function initialStyle(value: string | undefined, initial: string): boolean {
  return value === undefined || value === '' || value === initial
}
