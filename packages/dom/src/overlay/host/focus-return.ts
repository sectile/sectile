import type { AnchorElement } from '../../internal/anchor-element.js'
import { focusIsNowhere, holdsFocus, innermostFocusOf } from '../../internal/focus-loss.js'
import { availableFocusTarget, isFocusLeaving, restoreOutsideFocus } from '../focus.js'

import type { CreateOverlayFocusReturn } from './capability.contracts.js'

export const createFocusReturn: CreateOverlayFocusReturn = ({ surface, trigger, behavior }) => () => {
  const { restoreFocus, restoreFocusTarget } = behavior()
  if (!restoreFocus) return
  returnOverlayFocus(surface, restoreFocusTarget ?? undefined, trigger)
  // Nothing accepted the focus; it must still leave the surface before the surface turns inert.
  if (holdsFocus(surface)) (innermostFocusOf(surface) as HTMLElement).blur?.()
}

/**
 * Tries the requested target and then the trigger, without scrolling. Focus that the user or the application already
 * moved somewhere usable stays where it is, and a move under way is not taken back: an owner that controls the open
 * state closes the overlay in the middle of it.
 */
export function returnOverlayFocus(surface: HTMLElement, target: AnchorElement | undefined, trigger: AnchorElement | undefined): void {
  if (!isFocusLeaving() && !movedAway(surface, trigger)) restoreOutsideFocus(surface, target, trigger)
}

function movedAway(surface: HTMLElement, trigger: AnchorElement | undefined): boolean {
  const focused = innermostFocusOf(surface) as HTMLElement | null
  if (focused === null || focusIsNowhere(surface.ownerDocument)) return false
  if (holdsFocus(surface) || trigger !== undefined && holdsFocus(trigger)) return false
  return availableFocusTarget(focused)
}
