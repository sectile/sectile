import type { DialogInteractOutsideHandler, PopupCloseReason } from '@sectile/vue/dialog'

// The listeners of a Sectile popup root, with its own names and payloads.
export type OverlayListeners = {
  onCloseRequest?: (reason: PopupCloseReason) => void
  onAfterClose?: () => void
  onInteractOutside?: DialogInteractOutsideHandler
}
