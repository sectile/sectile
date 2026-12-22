import type { DialogOpenChangeRequestHandler } from '@sectile/vue/dialog'

// The listeners of a Sectile popup root, with its own names and payloads.
export type OverlayListeners = {
  onOpenChangeRequest?: DialogOpenChangeRequestHandler
  onAfterClose?: () => void
}
