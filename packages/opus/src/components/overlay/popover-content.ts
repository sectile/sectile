import { PopoverClose, PopoverContent } from "@sectile/vue/popover";
import { defineComponent, h, mergeProps } from "vue";
import OverlayPanelClose from "./OverlayPanelClose.vue";
import { withAnimatedOverlayPart } from "./overlay-motion-part";
import { useOverlayHover } from "./overlay-trigger";

const Surface = withAnimatedOverlayPart(PopoverContent, { panel: true });

export type PopoverCloseButtonOptions = { closeButton?: boolean; closeLabel?: string };

export const PopoverPanel = defineComponent({
  inheritAttrs: false,
  props: { closeButton: Boolean, closeLabel: { type: String, default: "닫기" } },
  setup(props, { attrs, slots }) {
    const hover = useOverlayHover();
    return () => h(Surface, hover ? mergeProps(attrs, hover.panelHandlers) : attrs, {
      ...slots,
      ...(props.closeButton ? { panelClose: () => h(OverlayPanelClose, { part: PopoverClose, label: props.closeLabel }) } : {}),
    });
  },
});
