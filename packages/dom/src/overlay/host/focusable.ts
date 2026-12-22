import { availableFocusTarget } from '../focus.js'

const FOCUSABLE = 'button,[href],input,select,textarea,[tabindex]'

function focusable(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => element.tabIndex >= 0 && availableFocusTarget(element))
}

export function firstFocusable(root: HTMLElement): HTMLElement | null { return focusable(root)[0] ?? null }
export function lastFocusable(root: HTMLElement): HTMLElement | null { return focusable(root).at(-1) ?? null }
