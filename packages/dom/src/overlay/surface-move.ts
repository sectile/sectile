import { focusElement } from './focus.js'

/** One owner-local capture; callers retire it on completion and presentation teardown. */
export interface SurfaceMoveFocus {
  readonly target: HTMLElement | undefined
  /** Scrolled elements with their offsets, which the browser resets when the surface is reinserted. */
  readonly scrolled: readonly (readonly [element: Element, left: number, top: number])[]
  readonly scope: Document | ShadowRoot
  readonly revision: number
}

export function captureSurfaceMoveFocus(root: HTMLElement, revision: number): SurfaceMoveFocus | undefined {
  const scope = root.getRootNode() as Document | ShadowRoot, focused = scope.activeElement as HTMLElement | null
  const target = focused?.isConnected && typeof focused.focus === 'function' && root.contains(focused) ? focused : undefined
  // A move is rare and bounded by the surface, so it reads the whole subtree once.
  const scrolled: [Element, number, number][] = []
  for (const element of [root, ...root.querySelectorAll?.('*') ?? []]) {
    if (element.scrollLeft || element.scrollTop) scrolled.push([element, element.scrollLeft, element.scrollTop])
  }
  return target === undefined && scrolled.length === 0 ? undefined : { target, scrolled, scope, revision }
}

/** The capability an overlay host takes for focus held across a portal move. */
export const surfaceMoveFocus: { readonly capture: typeof captureSurfaceMoveFocus; readonly restore: typeof restoreSurfaceMoveFocus } = {
  capture: captureSurfaceMoveFocus, restore: restoreSurfaceMoveFocus,
}

/** A move is not a new focus request and must not overwrite a newer native owner. */
export function restoreSurfaceMoveFocus(root: HTMLElement, held: SurfaceMoveFocus | undefined, revision: number): void {
  if (!held || held.scope !== root.getRootNode() || held.revision !== revision) return
  for (const [element, left, top] of held.scrolled) {
    // `scrollTo` with an instant behavior so that a smooth-scrolling surface does not animate back.
    if (root.contains(element)) element.scrollTo?.({ left, top, behavior: 'instant' })
  }
  const target = held.target, document = root.ownerDocument, focused = held.scope.activeElement
  if (target && target.ownerDocument === document && target.isConnected && root.contains(target)
    && (focused == null || focused === document.body || focused === document.documentElement)
    && !target.closest('[inert],[hidden],[aria-hidden="true"],:disabled')) focusElement(target)
}
