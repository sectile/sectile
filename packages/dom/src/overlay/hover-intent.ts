/**
 * What a popup that opens from a resting pointer needs from the platform: the delay, the path between trigger and
 * surface, and the one pointer-opened tooltip per document. When to open and close stays with each family.
 */
import { boundRects, isFiniteRect, rectContainsPoint, type Rect } from '@sectile/core/geometry'
import { isEventInside } from '../interact-outside.js'

export function hoverDelay(value: number | undefined, fallback = 0): number {
  const delay = value ?? fallback
  if (!Number.isFinite(delay) || delay < 0 || delay > 2_147_483_647) throw new RangeError('Hover delay must be finite milliseconds within the native timer range.')
  return delay
}

// No consumer can import this module, so its notes are line comments, which stay out of the published declarations.

// A touch never rests on an element, so it neither opens nor holds a popup.
export function pointerRests(event: Event): boolean { return (event as PointerEvent).pointerType !== 'touch' }

export interface HoverIntent {
  // Whether the pointer has left one part and is still on its way to the other.
  readonly onPath: boolean
  // Runs an action after a delay, in place of whatever was pending.
  after(action: () => void, delay: number): void
  // Calls `left` once the pointer has left the path from the part of this event to the destination, or at once when it is
  // already off that path. A pointer that goes straight into the destination calls nothing, because entering it follows.
  leave(event: Event, destination: HTMLElement | undefined, left: (event: Event) => void): void
  // Drops the pending action and the path.
  cancel(): void
}

export function createHoverIntent(): HoverIntent {
  let timer: ReturnType<typeof setTimeout> | undefined
  let path: { readonly document: Document; readonly area: Rect; readonly left: (event: Event) => void } | undefined
  const point = { x: 0, y: 0 }
  // Moves use only cached geometry, not DOM ancestry or layout.
  const move = (event: PointerEvent): void => {
    if (path === undefined || !pointerRests(event)) return
    point.x = event.clientX; point.y = event.clientY
    if (Number.isFinite(point.x) && Number.isFinite(point.y) && rectContainsPoint(path.area, point)) return
    const { left } = path
    cancel(); left(event)
  }
  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    path?.document.removeEventListener('pointermove', move)
    path = undefined
  }
  return {
    get onPath() { return path !== undefined },
    after(action, delay) {
      cancel()
      timer = setTimeout(() => { timer = undefined; action() }, delay)
    },
    leave(event, destination, left) {
      cancel()
      const { clientX: x, clientY: y, relatedTarget } = event as PointerEvent
      if (destination !== undefined) {
        if (relatedTarget && isEventInside({ target: relatedTarget } as Event, destination)) return
        const box = destination.getBoundingClientRect?.(), document = destination.ownerDocument
        if (document?.addEventListener && Number.isFinite(x) && Number.isFinite(y) && isFiniteRect(box) && box.width > 0 && box.height > 0) {
          // The event tells where the pointer went, not where it left, so the path starts at the part itself.
          const origin = (event.currentTarget as Partial<Element> | null)?.getBoundingClientRect?.()
          const area = boundRects(isFiniteRect(origin) ? origin : { x, y, width: 0, height: 0 }, box)
          if (rectContainsPoint(area, { x, y })) {
            path = { document, area, left }
            document.addEventListener('pointermove', move)
            return
          }
        }
      }
      left(event)
    },
    cancel,
  }
}

// An open tooltip that a newer one can retire.
export interface PointerTooltip {
  // Closes it when the pointer opened it.
  dismiss(): void
  // Closes it without its exit motion; one opened by focus stays when only pointer tooltips give way.
  replace(pointerOnly: boolean): void
}

// At most one pointer-opened tooltip per document; a neighboring trigger can lie on the path of the open one.
const pointerTooltips = new WeakMap<Document, PointerTooltip>()

// Entering a trigger closes the tooltip of another one before its own opens.
export function dismissPointerTooltip(document: Document | undefined, except: PointerTooltip): void {
  const current = document && pointerTooltips.get(document)
  if (current !== except) current?.dismiss()
}

export function claimPointerTooltip(document: Document | undefined, tooltip: PointerTooltip): void {
  if (!document) return
  const previous = pointerTooltips.get(document)
  pointerTooltips.set(document, tooltip)
  if (previous !== tooltip) previous?.replace(true)
}

export function releasePointerTooltip(document: Document | undefined, tooltip: PointerTooltip): void {
  if (document && pointerTooltips.get(document) === tooltip) pointerTooltips.delete(document)
}
