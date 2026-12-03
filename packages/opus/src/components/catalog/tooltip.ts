import { TooltipArrow, TooltipContent, TooltipRoot, TooltipTrigger, type TooltipGroup, type TooltipRootSlotProps } from "@sectile/vue/tooltip";
import { defineComponent, h, shallowRef, watch, type PropType, type VNodeChild } from "vue";
import { forwardComponentEvents, valueEvent, type ReplaceEventListeners, type ValueEventContext } from "../../component-events";
import { withAnimatedOverlayPart } from "./overlay-motion-part";
import { forwardOverlayEvents, type LegacyOverlayListeners, type OverlayEvents } from "./overlay-events";

const TooltipSurface = withAnimatedOverlayPart(TooltipContent, { frame: true });

type TooltipInstance = InstanceType<typeof TooltipRoot>;
type TooltipWithText = new () => Omit<TooltipInstance, "$props" | "$slots" | "$emit"> & {
  $props: ReplaceEventListeners<TooltipInstance["$props"], LegacyOverlayListeners | "onAnchorPositioned", OverlayEvents & {
    "position:anchor": [context: ValueEventContext<HTMLElement>];
  }> & { text?: string };
  $slots: TooltipInstance["$slots"] & { trigger?: (state: TooltipRootSlotProps) => VNodeChild };
};

const openMembers = new WeakMap<TooltipGroup, () => void>();

const TooltipGroupMember = defineComponent({
  props: {
    group: { type: Object as PropType<TooltipGroup>, required: true },
    open: Boolean,
    close: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    watch(() => props.open ? props.group : undefined, (group, _, onCleanup) => {
      if (!group) return;
      const { close } = props;
      const previous = openMembers.get(group);
      openMembers.set(group, close);
      previous?.();
      onCleanup(() => {
        if (openMembers.get(group) === close) openMembers.delete(group);
      });
    }, { flush: "post", immediate: true });

    return () => null;
  },
});

export const UITooltip = defineComponent({
  name: "UITooltip",
  inheritAttrs: false,
  props: { group: Object as PropType<TooltipGroup>, text: String, openDelay: { type: Number, default: 500 } },
  setup(props, { attrs, expose, slots }) {
    const forward = forwardOverlayEvents();
    const forwardAnchor = forwardComponentEvents({ onAnchorPositioned: ["onPosition:anchor", valueEvent<HTMLElement>] });
    const root = shallowRef<InstanceType<typeof TooltipRoot> | null>(null);
    const requestClose = () => root.value?.requestClose();
    expose({ requestClose });

    return () => h(TooltipRoot, { ...forwardAnchor(forward(attrs)), group: props.group, openDelay: props.openDelay, ref: root }, {
      default: (state: TooltipRootSlotProps) => [
        props.group && h(TooltipGroupMember, { group: props.group, open: state.open, close: requestClose }),
        slots.default ? slots.default(state) : slots.trigger && [
          h(TooltipTrigger, { asChild: true }, () => slots.trigger?.(state)),
          h(TooltipSurface, null, () => [h(TooltipArrow), props.text]),
        ],
      ],
    });
  },
}) as unknown as TooltipWithText;
