import { PopoverArrow, PopoverClose, PopoverContent, PopoverDescription, PopoverTitle } from '@sectile/vue/popover'
import { defineComponent, h, mergeProps } from 'vue'
import OverlayPanelClose from './OverlayPanelClose.vue'
import OverlayPanelSections from './OverlayPanelSections.vue'
import { withAnimatedOverlayPart } from './overlay-part.motion'

const Surface = /* @__PURE__ */ withAnimatedOverlayPart(PopoverContent, {
  panel: { sections: OverlayPanelSections, headings: [PopoverTitle, PopoverDescription], decorations: [PopoverArrow] },
})

export type PopoverPanelOptions = { closeButton?: boolean; closeLabel?: string; panelWidth?: string }

export const PopoverPanel = defineComponent({
  inheritAttrs: false,
  props: { closeButton: Boolean, closeLabel: String, panelWidth: String },
  setup(props, { attrs, slots }) {
    return () => {
      const width = props.panelWidth ? { 'data-panel-width': '', style: { '--opus-popover-width': props.panelWidth } } : {}
      return h(Surface, mergeProps(attrs, width), {
        ...slots,
        ...(props.closeButton ? { panelClose: () => h(OverlayPanelClose, { part: PopoverClose, label: props.closeLabel }) } : {}),
      })
    }
  },
})
