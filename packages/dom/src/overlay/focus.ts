import type { AnchorElement } from '../internal/anchor-element.js'

export function isFocusReturnTarget(target: AnchorElement | null | undefined): boolean {
  return target == null || (target.nodeType === 1 && typeof target.focus === 'function' && target.ownerDocument != null)
}

export function availableFocusTarget(element: AnchorElement): boolean {
  if (element.isConnected === false || element.hasAttribute?.('disabled') || element.closest?.('[hidden],[inert],[aria-hidden="true"],:disabled')) return false
  const view = element.ownerDocument?.defaultView
  if (view?.getComputedStyle === undefined) return true
  const targetStyle = view.getComputedStyle(element)
  if (targetStyle.visibility === 'hidden' || targetStyle.visibility === 'collapse') return false
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    const style = node === element ? targetStyle : view.getComputedStyle(node)
    if (style.display === 'none' || style.contentVisibility === 'hidden') return false
  }
  return true
}

let libraryMoves = 0

/** True while the library itself moves the focus; such a move is not the user leaving. */
export function isLibraryFocus(): boolean { return libraryMoves !== 0 }

let leaving: WeakRef<Event> | undefined

/** Names the `focusout` of a move the user makes out of an overlay. */
export function noteFocusLeave(event: Event): void { leaving = new WeakRef(event) }

/** True until that `focusout` ends: the document names no focused element yet, and the target must still receive it. */
export function isFocusLeaving(): boolean { return (leaving?.deref()?.eventPhase ?? 0) !== 0 }

/** An element that cannot say is treated as visibly focused. */
export function focusIsVisible(element: Element): boolean {
  try { return typeof element.matches !== 'function' || element.matches(':focus-visible') } catch { return true }
}

export function focusElement(element: AnchorElement | undefined): void {
  libraryMoves++
  try { element?.focus?.({ preventScroll: true }) }
  finally { libraryMoves-- }
}

/**
 * Focuses a popup descendant without scrolling the page, which may still
 * hold the popup at its unpositioned flow location, and reveals it only
 * within the scrollports between it and the popup root.
 */
export function focusPopupItem(element: HTMLElement, popup: HTMLElement): void {
  focusElement(element)
  const view = element.ownerDocument?.defaultView
  if (view?.getComputedStyle === undefined || !popup.contains(element)) return
  for (let port = element.parentElement; port !== null; port = port === popup ? null : port.parentElement) {
    if (port.scrollHeight <= port.clientHeight) continue
    const overflow = view.getComputedStyle(port).overflowY
    if (overflow !== 'auto' && overflow !== 'scroll') continue
    const item = element.getBoundingClientRect(), top = port.getBoundingClientRect().top + port.clientTop
    const above = item.top - top, below = item.bottom - top - port.clientHeight
    // Reveal the nearest edge; an item taller than the port keeps its start visible.
    if (above < 0) port.scrollTop += above
    else if (below > 0) port.scrollTop += Math.min(below, above)
  }
}

export function restoreOutsideFocus(root: HTMLElement, target: AnchorElement | undefined, fallback: AnchorElement | undefined): void {
  const tryFocus = (candidate: AnchorElement | undefined): boolean => {
    if (candidate === undefined || candidate.ownerDocument !== root.ownerDocument
      || root.contains(candidate) || !availableFocusTarget(candidate)) return false
    const scope = candidate.getRootNode?.() as Document | ShadowRoot | undefined
    const previous = scope?.activeElement
    focusElement(candidate)
    // Respect a different target chosen by a synchronous native focus handler.
    return scope === undefined || scope.activeElement === candidate || scope.activeElement !== previous
  }
  if (!tryFocus(target) && fallback !== target) tryFocus(fallback)
}
