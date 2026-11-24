import { CircleCheck, X } from "@lucide/vue";
import { ToastClose, ToastDescription, ToastRoot, ToastTitle, type ToastRootSlotProps } from "@sectile/vue/toast";
import { defineComponent, h, type Component, type PropType } from "vue";
import UIButton from "../button/UIButton.vue";
import UIItemIcon from "../UIItemIcon.vue";
import { controlFlag } from "../clear/clearable";
import { withAnimatedOverlayPart } from "./overlay-motion-part";

const ToastSurface = withAnimatedOverlayPart(ToastRoot, { frame: false, trackAnchor: false, compress: true });

export const UIToast = defineComponent({
  name: "UIToast",
  inheritAttrs: false,
  props: { icon: [Object, Function] as PropType<Component> },
  setup(props, { attrs, slots }) {
    return () => h(ToastSurface as Component, attrs, slots.default || controlFlag(attrs.asChild ?? attrs["as-child"])
      ? slots
      : { default: ({ toast }: ToastRootSlotProps) => [
        (props.icon || toast?.kind === "success") &&
          h(UIItemIcon, { icon: props.icon ?? CircleCheck, class: "ui-toast__status-icon" }),
        h(ToastTitle),
        toast?.description && h(ToastDescription),
        h(ToastClose as Component, { asChild: true }, () => h(UIButton, { size: "sm", variant: "ghost", icon: X })),
      ] });
  },
}) as unknown as { new(): InstanceType<typeof ToastRoot> & { $props: { icon?: Component } } };
