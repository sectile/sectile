import { availableFocusTarget } from '../focus.js'

const FOCUSABLE = 'button,[href],input,select,textarea,summary,iframe,audio[controls],video[controls],[contenteditable]:not([contenteditable="false"]),[tabindex]'

function tabbable(element: HTMLElement): boolean {
  // Browsers report -1 for an editable host that has no tabindex, although Tab reaches it.
  return (element.tabIndex >= 0 || (element.isContentEditable === true && !element.hasAttribute('tabindex'))) && availableFocusTarget(element)
}

function focusable(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(tabbable)
}

export function firstFocusable(root: HTMLElement): HTMLElement | null { return focusable(root)[0] ?? null }
export function lastFocusable(root: HTMLElement): HTMLElement | null { return focusable(root).at(-1) ?? null }

/** The first tabbable element after `origin` in document order that no `skipped` element holds. */
export function nextFocusable(origin: HTMLElement, skipped: readonly HTMLElement[]): HTMLElement | null {
  for (const element of origin.ownerDocument.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    const position = origin.compareDocumentPosition(element)
    // 4 follows the origin; 16 is inside it.
    if ((position & 4) === 0 || (position & 16) !== 0 || element.hasAttribute('data-sectile-focus-guard')) continue
    if (tabbable(element) && !skipped.some((holder) => holder.contains(element))) return element
  }
  return null
}
