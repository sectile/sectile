import { PopoverClose, PopoverContent } from "@sectile/vue/popover";
import { defineComponent, h, mergeProps } from "vue";
import OverlayPanelClose from "./OverlayPanelClose.vue";
import { withAnimatedOverlayPart } from "./overlay.motion-part";
import { useOverlayHover } from "./overlay.trigger";

const Surface = withAnimatedOverlayPart(PopoverContent, { panel: true });

export type PopoverPanelOptions = { closeButton?: boolean; closeLabel?: string; panelWidth?: string };

export const PopoverPanel = defineComponent({
  inheritAttrs: false,
  props: { closeButton: Boolean, closeLabel: { type: String, default: "닫기" }, panelWidth: String },
  setup(props, { attrs, slots }) {
    const hover = useOverlayHover();
    return () => {
      const width = props.panelWidth ? { "data-panel-width": "", style: { "--ui-popover-width": props.panelWidth } } : {};
      return h(Surface, mergeProps(attrs, width, hover?.panelHandlers ?? {}), {
        ...slots,
        ...(props.closeButton ? { panelClose: () => h(OverlayPanelClose, { part: PopoverClose, label: props.closeLabel }) } : {}),
      });
    };
  },
});
