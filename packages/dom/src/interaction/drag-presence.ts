import { within } from './gesture.js'

/**
 * Follows a native drag over an element and what lies inside it. The browser tells every node that the drag enters and
 * then the one that it left. Not every browser says where it went from there, so the entered nodes are kept.
 */
export class DragPresence {
  readonly #entered = new Set<EventTarget>()

  /** Takes an enter, or an over of a drag that was there before anybody listened. */
  public enter(event: DragEvent): void {
    const node = nodeOf(event)
    if (node !== null) this.#entered.add(node)
  }

  /** Takes a leave, and tells whether the drag is still over the element. */
  public leave(event: DragEvent, element: Element): boolean {
    const node = nodeOf(event), next = event.relatedTarget
    if (node !== null) this.#entered.delete(node)
    if (next !== null) {
      if (lies(next, element)) return true
      this.#entered.clear()
    }
    // A node that was taken out meanwhile never tells that the drag left it.
    for (const entered of this.#entered) if (!lies(entered, element)) this.#entered.delete(entered)
    return this.#entered.size > 0
  }

  public end(): void { this.#entered.clear() }
}

/** The node itself, also one inside the shadow tree of an element. */
function nodeOf(event: DragEvent): EventTarget | null { return event.composedPath()[0] ?? event.target }

/** A browser may name something of its own, which cannot be read and lies outside. */
function lies(target: EventTarget, element: Element): boolean {
  try { return within(target as Node, element) } catch { return false }
}
