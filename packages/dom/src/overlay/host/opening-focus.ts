import { focusedElementOf } from '../../internal/focus-loss.js'
import { availableFocusTarget, focusElement } from '../focus.js'
import { openingFocusable } from './focusable.js'

import type { CreateOverlayOpeningFocus } from './capability.contracts.js'

export const createOpeningFocus: CreateOverlayOpeningFocus = ({ surface, behavior, hoverOpened }) => {
  let applied = false, concealed = false
  const apply = (): void => {
    const { autoFocus, initialFocus } = behavior()
    if (applied || !autoFocus || surface.hidden || hoverOpened()) return
    // Nothing in a concealed surface takes focus.
    concealed = surface.style?.visibility === 'hidden'
    if (concealed) return
    const target = initialFocus !== undefined && availableFocusTarget(initialFocus) ? initialFocus : openingFocusable(surface) ?? surface
    focusElement(target)
    applied = focusedElementOf(target) === target
  }
  return {
    apply,
    positioned() {
      if (!concealed) return
      apply()
      // A surface that stays concealed waits for its anchor, which may return while the focus is needed elsewhere.
      concealed = false
    },
    reset() { applied = concealed = false },
    skip() { applied = true },
  }
}
