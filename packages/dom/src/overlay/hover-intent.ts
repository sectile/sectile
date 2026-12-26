/**
 * What a popup that opens from a resting pointer needs from the platform: the delay, the path between trigger and
 * surface, and the one pointer-opened tooltip per document. When to open and close stays with each family.
 */
import { boundRects, isFiniteRect, rectContainsPoint, type Rect } from '@sectile/core/geometry'
import { isEventInside } from '../interact-outside.js'
import { pointerRests } from './popup/popup-open-intent.js'
import type { PopupFocusHoverBinding, PopupFocusHoverHooks, PopupTriggerConnection } from './popup/popup.connection.js'

export function hoverDelay(value: number | undefined, fallback = 0): number {
  const delay = value ?? fallback
  if (!Number.isFinite(delay) || delay < 0 || delay > 2_147_483_647) throw new RangeError('Hover delay must be finite milliseconds within the native timer range.')
  return delay
}

// No consumer can import this module, so its notes are line comments, which stay out of the published declarations.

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

// Whether the resting pointer opened a popup. Its owner may accept the opening later than it was asked for, or never.
export interface HoverOrigin {
  readonly opened: boolean
  // Asks for an opening, or for an open popup to stay or move; `resting` when the pointer only rested.
  ask(resting: boolean): void
  // Takes what the owner holds. A new opening belongs to the question that waits for its answer.
  accept(open: boolean): void
  // Drops a question that got no answer.
  settle(): void
  // The pointer went away without an answer: an opening after this delay has nothing to do with it.
  left(delay: number): void
}

export function createHoverOrigin(intent: HoverIntent): HoverOrigin {
  let open = false, asked = false, opened = false
  const settle = (): void => { asked = false }
  return {
    get opened() { return opened },
    ask(resting) { if (open) opened = resting; else asked = resting },
    accept(next) {
      if (next === open) return
      open = next; opened = next && asked
      settle()
    },
    settle,
    left(delay) { if (asked) intent.after(settle, delay) },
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

// The input of one trigger. It belongs to the trigger, and the surface of a popup joins it while that popup is connected.
export interface TriggerInput extends PopupTriggerConnection {
  attach(root: HTMLElement, hooks: PopupFocusHoverHooks, id?: string): PopupFocusHoverBinding
}

const inputs = new WeakMap<PopupTriggerConnection, TriggerInput>()

// Hands an input to a caller that may connect it, but leaves joining it to the popups.
export function publishTriggerInput(input: TriggerInput): PopupTriggerConnection {
  const connection: PopupTriggerConnection = Object.freeze({ connect: input.connect, sync: input.sync, disconnect: input.disconnect })
  inputs.set(connection, input)
  return connection
}

// Joins the input of a connected trigger, or an own one that ends with the popup.
export function joinTriggerInput(connection: PopupTriggerConnection | undefined, own: () => TriggerInput,
  { root, id, hooks }: { readonly root: HTMLElement; readonly id?: string | undefined; readonly hooks: PopupFocusHoverHooks }): PopupFocusHoverBinding {
  if (connection !== undefined) {
    const input = inputs.get(connection)
    if (input === undefined) throw new TypeError('A trigger connection must be created by createTooltipTrigger or createPopoverTrigger.')
    return input.attach(root, hooks, id)
  }
  const input = own()
  const binding = input.attach(root, hooks, id)
  const disconnect = (): void => { try { binding.disconnect() } finally { input.disconnect() } }
  try { input.connect() } catch (error) { try { disconnect() } catch { /* Preserve admission failure. */ } throw error }
  return { ...binding, disconnect }
}
