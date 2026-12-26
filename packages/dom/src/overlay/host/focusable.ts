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

/**
 * Whether Tab, or Shift+Tab when `backward`, still has somewhere to go inside `root` from `from`.
 * `from` may itself be outside the Tab order.
 */
export function tabbableBeyond(root: HTMLElement, from: HTMLElement, backward: boolean): boolean {
  // 2 precedes, 4 follows.
  const direction = backward ? 2 : 4
  return focusable(root).some((element) => (from.compareDocumentPosition(element) & direction) !== 0)
}

/**
 * The first tabbable element after `origin` in document order that no `skipped` element holds. After the shadow tree of
 * the origin comes what follows its host, so only elements of one tree are ever compared.
 */
export function nextFocusable(origin: HTMLElement, skipped: readonly HTMLElement[]): HTMLElement | null {
  let from: Element | undefined = origin
  while (from !== undefined) {
    const scope = (from.getRootNode?.() ?? origin.ownerDocument) as Document | ShadowRoot
    for (const element of scope.querySelectorAll<HTMLElement>(FOCUSABLE)) {
      const position = from.compareDocumentPosition(element)
      // 4 follows the origin; 16 is inside it.
      if ((position & 4) === 0 || (position & 16) !== 0 || element.hasAttribute('data-sectile-focus-guard')) continue
      if (tabbable(element) && !skipped.some((holder) => holder.contains(element))) return element
    }
    from = (scope as Partial<ShadowRoot>).host
  }
  return null
}
