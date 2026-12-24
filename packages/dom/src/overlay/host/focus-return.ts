import { availableFocusTarget, isFocusLeaving, restoreOutsideFocus } from '../focus.js'

import type { CreateOverlayFocusReturn } from './capability.contracts.js'

export const createFocusReturn: CreateOverlayFocusReturn = ({ surface, trigger, behavior }) => () => {
  const { restoreFocus, restoreFocusTarget } = behavior()
  if (!restoreFocus) return
  returnOverlayFocus(surface, restoreFocusTarget ?? undefined, trigger)
  const focused = surface.ownerDocument?.activeElement
  // Nothing accepted the focus; it must still leave the surface before the surface turns inert.
  if (focused !== null && focused !== undefined && surface.contains(focused)) (focused as HTMLElement).blur?.()
}

/**
 * Tries the requested target and then the trigger, without scrolling. Focus that the user or the application already
 * moved somewhere usable stays where it is, and a move under way is not taken back: an owner that controls the open
 * state closes the overlay in the middle of it.
 */
export function returnOverlayFocus(surface: HTMLElement, target: HTMLElement | undefined, trigger: HTMLElement | undefined): void {
  if (!isFocusLeaving() && !movedAway(surface, trigger)) restoreOutsideFocus(surface, target, trigger)
}

function movedAway(surface: HTMLElement, trigger: HTMLElement | undefined): boolean {
  const document = surface.ownerDocument
  let focused = document?.activeElement as HTMLElement | null | undefined
  while (focused?.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement as HTMLElement
  if (focused === null || focused === undefined || focused === document.body || focused === document.documentElement) return false
  if (focused === trigger || trigger?.contains?.(focused) === true || surface.contains(focused)) return false
  return availableFocusTarget(focused)
}
