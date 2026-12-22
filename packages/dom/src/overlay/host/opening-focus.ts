import { availableFocusTarget, focusElement } from '../focus.js'
import { firstFocusable } from './focusable.js'

import type { CreateOverlayOpeningFocus } from './capability.contracts.js'

export const createOpeningFocus: CreateOverlayOpeningFocus = ({ surface, behavior, hoverOpened }) => {
  let applied = false
  return {
    apply() {
      const { autoFocus, initialFocus } = behavior()
      if (applied || !autoFocus || surface.hidden || hoverOpened()) return
      const target = initialFocus !== undefined && availableFocusTarget(initialFocus) ? initialFocus : firstFocusable(surface) ?? surface
      focusElement(target)
      applied = surface.ownerDocument?.activeElement === target
    },
    reset() { applied = false },
    skip() { applied = true },
  }
}
