import type { AnchorElement } from '../position.js'

export interface AnchorAvailabilityOptions {
  /** Counts an inert anchor as available. An open modal popup makes the page behind it inert, its own anchor included. */
  readonly allowInert?: boolean
}

/** Whether a popup can open from this element: a person sees it, and it is neither disabled nor inert. */
export function isAnchorAvailable(anchor: AnchorElement, { allowInert = false }: AnchorAvailabilityOptions = {}): boolean {
  return anchor.isConnected && anchor.getClientRects().length > 0
    && anchor.closest(allowInert ? '[hidden]' : '[hidden], [inert]') === null
    && !anchor.matches(':disabled, [aria-disabled="true"]')
    && anchor.ownerDocument.defaultView?.getComputedStyle(anchor).visibility === 'visible'
}

const STATES = ['class', 'style', 'hidden', 'inert', 'disabled', 'aria-disabled']

/**
 * Tells when anchors may have become available, or stopped being so, for a popup that waits for one. Read
 * `isAnchorAvailable` then. It follows their size and the state and place of the elements above them, O(depth) for
 * each anchor. A style sheet that shows an element without changing its size is not noticed. The returned function
 * ends it.
 */
export function watchAnchorAvailability(anchors: readonly AnchorElement[], changed: () => void): () => void {
  const view = anchors[0]?.ownerDocument.defaultView
  if (!view) return () => {}
  const follow = (): void => {
    for (const anchor of anchors) {
      for (let node: Node | null = anchor; node !== null; node = node.parentNode ?? (node as Partial<ShadowRoot>).host ?? null) {
        states.observe(node, node.nodeType === 1 ? { childList: true, attributeFilter: STATES } : { childList: true })
      }
    }
  }
  const states = new view.MutationObserver((records) => {
    // An anchor that was moved has other elements above it now.
    if (records.some((record) => record.type === 'childList')) {
      states.disconnect()
      follow()
    }
    changed()
  })
  const sizes = typeof view.ResizeObserver === 'function' ? new view.ResizeObserver(changed) : undefined
  follow()
  for (const anchor of anchors) sizes?.observe(anchor)
  return () => {
    states.disconnect()
    sizes?.disconnect()
  }
}
