/** The native listeners of a connection, and their handover to the connection that replaces it. */

interface Listener {
  /** Undefined once detached, so whoever still holds the native listener does not hold the element. */
  target: EventTarget | undefined
  readonly type: string
  /** Its place among the listeners of every connection, which a handover keeps. */
  readonly order: number
  readonly native: (event: Event) => void
  handler: ((event: Event) => void) | undefined
}

interface Replacement {
  /** What the connections have released and no other has taken over. */
  readonly released: Listener[]
  /** What the connections attached, because nothing was released for it yet. */
  readonly attached: { readonly owner: ConnectionListeners; readonly listener: Listener }[]
  /** The drags that the connections have left, by the element that captures the pointer. */
  readonly drags: Map<HTMLElement, PointerDrag>
  /** What waits for the drag of an element, because its connection was there before the other one left. */
  readonly takers: Map<HTMLElement, DragTaker>
}

/** Takes over a drag, or refuses it. */
type DragTaker = (drag: PointerDrag) => boolean

/** A pointer that drags a control, and the part that it moves when the control has several. */
export interface PointerDrag {
  readonly pointerId: number
  readonly part?: unknown
}

/** Connects what a control needs. A connection that fails to start leaves nothing behind. */
export function startConnection(connect: () => void, disconnect: () => void): void {
  try { connect() } catch (error) {
    try { disconnect() } catch { /* The first failure is the one to tell. */ }
    throw error
  }
}

let count = 0
let replacement: Replacement | undefined

/**
 * Runs a synchronous replacement that disconnects one connection and creates another for the same elements, in either
 * order.
 *
 * Browsers call an element's listeners from the list they had when the event reached it, and run microtasks between
 * them. A connection replaced there would drop the event: its own listeners are gone and those of its successor are not
 * on that list. Inside the replacement the successor takes over the listeners in place, so it receives the event, once.
 * It takes over a pointer drag in the same way, so an owner that renders while a value is dragged does not end the drag.
 */
export function replaceConnection<Value>(replace: () => Value): Value {
  const outer = replacement
  const { released, attached, drags } = replacement = { released: [], attached: [], drags: new Map(), takers: new Map() } as Replacement
  try { return replace() }
  finally {
    replacement = outer
    for (const { owner, listener } of attached) {
      const former = takeEarliest(released, listener.target, listener.type)
      if (former !== undefined && !owner.exchange(listener, former)) released.push(former)
    }
    for (const [target, drag] of drags) releasePointer(target, drag)
    detachAll(released)
  }
}

/** Ends the drag of a connection that disconnects, or leaves it to the connection that replaces it. */
export function retireDrag(target: HTMLElement, drag: PointerDrag): void {
  if (replacement === undefined) releasePointer(target, drag)
  else if (replacement.takers.get(target)?.(drag) === true) replacement.takers.delete(target)
  else replacement.drags.set(target, drag)
}

/** Offers the drag that the replaced connection has left on the element, or will leave before the replacement ends. */
export function takeDrag(target: HTMLElement, take: DragTaker): void {
  const drag = replacement?.drags.get(target)
  if (drag === undefined) replacement?.takers.set(target, take)
  else if (take(drag)) replacement?.drags.delete(target)
}

export function releasePointer(target: HTMLElement, { pointerId }: PointerDrag): void {
  if (target.hasPointerCapture?.(pointerId)) target.releasePointerCapture?.(pointerId)
}

/** A listener that fails to detach does not keep the others attached. */
function detachAll(listeners: readonly Listener[]): void {
  let failure: { readonly error: unknown } | undefined
  for (const listener of listeners) {
    try { detach(listener) } catch (error) { failure ??= { error } }
  }
  if (failure !== undefined) throw failure.error
}

function detach(listener: Listener): void {
  const { target } = listener
  listener.target = undefined
  target?.removeEventListener(listener.type, listener.native)
}

/** A connection attaches its listeners in the order its predecessor did, so the earliest one of a type is its own. */
function takeEarliest(listeners: Listener[], target: EventTarget | undefined, type: string): Listener | undefined {
  let found = -1
  for (let index = 0; index < listeners.length; index += 1) {
    const candidate = listeners[index] as Listener
    if (candidate.target !== target || candidate.type !== type) continue
    if (found === -1 || candidate.order < (listeners[found] as Listener).order) found = index
  }
  return found === -1 ? undefined : listeners.splice(found, 1)[0]
}

/** Bubbling listeners that one connection owns. */
export class ConnectionListeners {
  readonly #listeners: Listener[] = []

  public add<Type extends keyof HTMLElementEventMap>(
    target: HTMLElement | undefined, type: Type, handler: (event: HTMLElementEventMap[Type]) => void,
  ): void
  public add(target: HTMLElement | undefined, type: string, handler: (event: Event) => void): void
  public add(target: HTMLElement | undefined, type: string, handler: (event: never) => void): void {
    if (target === undefined) return
    const former = replacement === undefined ? undefined : takeEarliest(replacement.released, target, type)
    const listener: Listener = former ?? {
      target, type, order: count += 1, handler: undefined, native: (event) => { listener.handler?.(event) },
    }
    listener.handler = handler as (event: Event) => void
    // Owned before it is attached, so a connection that fails while it attaches can remove what it has.
    this.#listeners.push(listener)
    if (former !== undefined) return
    replacement?.attached.push({ owner: this, listener })
    target.addEventListener(type, listener.native)
  }

  /** Removes the listeners of one element, or all of them. */
  public remove(target?: HTMLElement): void {
    const removed: Listener[] = replacement === undefined ? [] : replacement.released
    let kept = 0
    for (const listener of this.#listeners) {
      if (target !== undefined && listener.target !== target) { this.#listeners[kept] = listener; kept += 1; continue }
      listener.handler = undefined
      removed.push(listener)
    }
    this.#listeners.length = kept
    if (replacement === undefined) detachAll(removed)
  }

  /** Moves an own listener to the place of another one; false when it is no longer this connection's. */
  public exchange(own: Listener, place: Listener): boolean {
    const index = this.#listeners.indexOf(own)
    if (index === -1) return false
    place.handler = own.handler
    own.handler = undefined
    detach(own)
    this.#listeners[index] = place
    return true
  }
}
