import type { DialogOpenChangeRequestHandler, LayerCloseReason } from '@sectile/vue/dialog'
import { shallowRef } from 'vue'

// The listeners of a Sectile popup root, with its own names and payloads.
export type OverlayListeners = {
  onOpenChangeRequest?: DialogOpenChangeRequestHandler
  onAfterClose?: () => void
}

type PopupHandle = { requestClose?: (reason?: LayerCloseReason) => void }

/** Exposes `requestClose` of the popup root a component renders with the returned ref. */
export function forwardRequestClose(expose: (exposed: Required<PopupHandle>) => void) {
  const root = shallowRef<PopupHandle>()
  expose({ requestClose: reason => root.value?.requestClose?.(reason) })
  return root
}
