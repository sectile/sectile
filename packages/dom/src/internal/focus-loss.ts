/** Focus that leaves an element for nowhere, and an owner that takes it. */

interface FocusLossOptions<Place> {
  /** Where the focused element stands, read while it is still there. */
  place(element: Element): Place
  /** With `removed` the focused element was taken out; without it a person or a script left it. */
  lost(place: Place, removed: boolean): void
}

/**
 * Tells when focus inside `root` left for nowhere. Focus that moved on to another element inside `root` is not told.
 *
 * Chromium reports a removal as a `focusout` while the element is still connected, the same as a click on the page
 * body; Firefox reports nothing. So the child lists above the focused element are observed while it has the focus,
 * and a focus that left to nowhere is told apart a microtask later. Cost: O(depth) per focus move, and nothing while
 * the focus is elsewhere. The returned function ends it.
 */
export function watchFocusLoss<Place>(root: HTMLElement, { place, lost }: FocusLossOptions<Place>): () => void {
  const document = root.ownerDocument
  const Observer = document.defaultView?.MutationObserver
  let held: { readonly element: Element; readonly place: Place } | null = null
  const release = (): void => { held = null; observer?.disconnect() }
  const settle = (): void => {
    if (held === null) return
    const { element, place } = held
    if (focusedElementOf(root) === element) { observe(element); return }
    release()
    lost(place, !element.isConnected)
  }
  const observer = typeof Observer === 'function' ? new Observer(settle) : undefined
  const observe = (element: Element): void => {
    observer?.disconnect()
    for (let parent = element.parentNode; parent !== null; parent = parent.parentNode) {
      observer?.observe(parent, { childList: true })
      if (parent === root) break
    }
  }
  const focusin = (event: FocusEvent): void => {
    const element = event.target as Element
    held = { element, place: place(element) }
    observe(element)
  }
  const focusout = (event: FocusEvent): void => {
    if (event.relatedTarget !== null) { release(); return }
    // A window that loses focus leaves the element focused for when it comes back.
    if (!document.hasFocus()) return
    const element = event.target as Element
    if (held?.element !== element) held = { element, place: place(element) }
    queueMicrotask(() => { if (held?.element === element) settle() })
  }
  root.addEventListener('focusin', focusin)
  root.addEventListener('focusout', focusout)
  return () => {
    release()
    root.removeEventListener('focusin', focusin)
    root.removeEventListener('focusout', focusout)
  }
}

/** The focused element in the tree that holds `node`. For focus inside a shadow tree the document only names the host. */
export function focusedElementOf(node: Node): Element | null {
  const scope = node.getRootNode?.() as Partial<DocumentOrShadowRoot> | undefined
  return scope?.activeElement ?? node.ownerDocument?.activeElement ?? null
}

/** The innermost focused element, also when an open shadow tree inside the one that holds `node`, or outside it, has it. */
export function innermostFocusOf(node: Node): Element | null {
  let focused = focusedElementOf(node)
  while (focused?.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement
  return focused
}

/** Whether the focus is on `root` or inside it. */
export function holdsFocus(root: Element): boolean {
  const focused = focusedElementOf(root)
  return focused !== null && (focused === root || root.contains(focused))
}

/** Whether an item in `root` itself has the focus, not a control inside the item. */
export function holdsItemFocus(root: Element, itemSelector: string): boolean {
  const focused = focusedElementOf(root)
  return focused !== null && root.contains(focused) && focused.matches(itemSelector)
}

/**
 * Notes where the focus is before a control handles an event. The returned function says whether the control may take
 * the focus into `root` for it: not once the application gave it to another control, and after a `click` not while
 * another control kept it, as an editor does beside its tools.
 */
export function watchFocusTurn(root: HTMLElement, click = false): () => boolean {
  const before = click ? null : focusedElsewhere(root)
  return () => {
    const now = focusedElsewhere(root)
    return now === null || now === before
  }
}

/** The focused control outside `root`. An element around `root`, such as the page or a dialog, is no other control. */
function focusedElsewhere(root: HTMLElement): Element | null {
  const focused = focusedElementOf(root)
  return focused === null || focused.contains(root) || root.contains(focused) ? null : focused
}

/** Whether a `focusout` takes the focus out of `root`. A window that loses the focus keeps its place for later. */
export function leavesRoot(root: HTMLElement, event: FocusEvent): boolean {
  const next = event.relatedTarget as Node | null
  return next === null ? root.ownerDocument.hasFocus() : !root.contains(next)
}

/** Whether no element holds the focus, as after the focused one was removed. */
export function focusIsNowhere(document: Document): boolean {
  const focused = document.activeElement
  return focused === null || focused === document.body || focused === document.documentElement
}

/** Knows whether the focus is in a control, also right after the application removed the element that had it. */
export class FocusPresence {
  readonly #root: HTMLElement
  #held: Element | undefined

  public constructor(root: HTMLElement) { this.#root = root }

  /** Takes each `focusin` of the root. */
  public enter(event: FocusEvent): void { this.#held = event.target as Element }

  /** Takes each `focusout` of the root. */
  public leave(event: FocusEvent): void {
    if (!leavesRoot(this.#root, event)) return
    if (event.relatedTarget !== null) { this.#held = undefined; return }
    const from = event.target as Element
    // Only a removed element is still connected here and gone a moment later.
    queueMicrotask(() => { if (from.isConnected && !holdsFocus(this.#root)) this.#held = undefined })
  }

  /** The person has left, whatever becomes of the element that they were at. */
  public forget(): void { this.#held = undefined }

  public holds(): boolean {
    const holds = holdsFocus(this.#root) || (this.#held?.isConnected === false && focusIsNowhere(this.#root.ownerDocument))
    if (!holds) this.#held = undefined
    return holds
  }
}

/**
 * Focuses an element that takes no focus by itself, such as a cell or a region. It is focusable by script only, and
 * only while it holds the focus. The returned function puts it back early.
 */
export function lendFocus(owner: HTMLElement): () => void {
  if (owner.hasAttribute('tabindex')) {
    owner.focus({ preventScroll: true })
    return () => {}
  }
  owner.setAttribute('tabindex', '-1')
  const release = (): void => {
    owner.removeEventListener('blur', blur)
    owner.removeAttribute('tabindex')
  }
  // A window that loses focus gives it back to the owner, which must still take it then.
  const blur = (): void => { if (owner.ownerDocument.hasFocus()) release() }
  owner.addEventListener('blur', blur)
  owner.focus({ preventScroll: true })
  return release
}
