import { PopoverArrow, PopoverClose, PopoverContent, PopoverDescription, PopoverHandle, PopoverOverlay, PopoverTitle } from '@sectile/vue/popover'
import { defineComponent, h, inject, mergeProps } from 'vue'
import OverlayPanelClose from './OverlayPanelClose.vue'
import OverlayPanelSections from './OverlayPanelSections.vue'
import { overlayPanelRoot } from './overlay.controller'
import { withAnimatedOverlayPart } from './overlay-part.motion'
import { overlaySheet } from './overlay-sheet'

const Surface = /* @__PURE__ */ withAnimatedOverlayPart(PopoverContent, {
  panel: { sections: OverlayPanelSections, headings: [PopoverTitle, PopoverDescription], decorations: [PopoverArrow, PopoverHandle] },
  sheet: { overlay: PopoverOverlay },
})

export type PopoverPanelOptions = { showClose?: boolean; closeLabel?: string; panelWidth?: string }

export const PopoverPanel = defineComponent({
  inheritAttrs: false,
  // Absent differs from false: without it the root decides.
  props: { showClose: { type: Boolean, default: undefined }, closeLabel: String, panelWidth: String },
  setup(props, { attrs, slots }) {
    const root = inject(overlayPanelRoot, undefined)
    const sheet = inject(overlaySheet, undefined)
    return () => {
      const width = props.panelWidth ? { 'data-panel-width': '', style: { '--opus-popover-width': props.panelWidth } } : {}
      return h(Surface, mergeProps(attrs, width), {
        ...slots,
        ...(sheet?.presented ? { panelDecoration: () => [h(PopoverHandle)] } : {}),
        ...(props.showClose ?? (sheet?.presented || root?.modal) ? { panelClose: () => h(OverlayPanelClose, { part: PopoverClose, label: props.closeLabel }) } : {}),
      })
    }
  },
})
