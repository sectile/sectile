import { h, type Component, type VNode } from 'vue'
import OverlayPanelClose from './OverlayPanelClose.vue'

/** The parts of one overlay family that only its sheet shows. */
export interface OverlaySheetParts {
  readonly overlay: Component
  /** Drawn above the content, outside the list or menu in it. A panel places its handle and close control itself. */
  readonly bar?: () => VNode
}

export function overlaySheetParts(overlay: Component, handle: Component, close: Component): Required<OverlaySheetParts> {
  return { overlay, bar: () => h('div', { key: 'bar', class: 'opus-sheet-bar' }, [h(handle), h(OverlayPanelClose, { part: close })]) }
}
