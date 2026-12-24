import { h, type Component, type VNode } from 'vue'
import OverlayPanelClose from './OverlayPanelClose.vue'

/** The parts of one overlay family that only its sheet shows. */
export interface OverlaySheetParts {
  readonly overlay: Component
  /** Drawn above the content, outside the list or menu in it. A panel places its handle and close control itself. */
  readonly bar?: () => VNode
}

/** Without a handle the bar is not drawn: a press outside closes the sheet, and only assistive technology meets the close control. */
export function overlaySheetParts(overlay: Component, handle: Component | undefined, close: Component): Required<OverlaySheetParts> {
  return {
    overlay,
    bar: () => handle
      ? h('div', { key: 'bar', class: 'opus-sheet-bar' }, [h(handle), h(OverlayPanelClose, { part: close })])
      : h('div', { key: 'bar', class: 'opus-sheet-bar', 'data-opus-sheet-bar': 'hidden' }, [h(OverlayPanelClose, { part: close, tabindex: -1 })]),
  }
}
