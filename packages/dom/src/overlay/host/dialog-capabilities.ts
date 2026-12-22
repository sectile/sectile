import { surfaceMoveFocus } from '../surface-move.js'
import { createFocusLeave } from './focus-leave.js'
import { createFocusReturn } from './focus-return.js'
import { createModality } from './modality.js'
import { createOpeningFocus } from './opening-focus.js'
import type { OverlayCapabilityFactories } from './capability.contracts.js'

/** What dialog, alert dialog, drawer and popover add to the host. A tooltip imports none of it. */
export const dialogCapabilities: OverlayCapabilityFactories = {
  modality: createModality,
  openingFocus: createOpeningFocus,
  focusReturn: createFocusReturn,
  moveFocus: surfaceMoveFocus,
  focusLeave: createFocusLeave,
}
