import { TooltipArrow, TooltipContent, TooltipRoot, TooltipTrigger, type TooltipGroup, type TooltipRootSlotProps } from "@sectile/vue/tooltip";
import { defineComponent, h, inject, mergeProps, onBeforeUnmount, provide, shallowRef, watch, type InjectionKey, type PropType, type Ref, type VNodeChild } from "vue";
import { forwardComponentEvents, valueEvent, type ReplaceEventListeners, type ValueEventContext } from "../../component.events";
import { withAnimatedOverlayPart } from "./overlay.motion-part";
import { forwardOverlayEvents, type OverlayRootListeners, type OverlayEvents } from "./overlay.events";

const tooltipReplaced = Symbol() as InjectionKey<Readonly<Ref<boolean>>>;
interface TooltipTriggerInteraction {
  enter(document: Document): void;
  close(): void;
}
const tooltipTriggerInteraction = Symbol() as InjectionKey<TooltipTriggerInteraction>;
const AnimatedTooltipSurface = withAnimatedOverlayPart(TooltipContent, { animateSize: false });

export const TooltipHoverTrigger = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    const interaction = inject(tooltipTriggerInteraction, undefined);
    if (!interaction) return () => h(TooltipTrigger, attrs, slots);

    return () => h(TooltipTrigger, mergeProps(attrs, {
      onMouseenter(event: MouseEvent) {
        interaction.enter((event.currentTarget as HTMLElement).ownerDocument);
      },
      onFocus(event: FocusEvent) {
        const element = event.currentTarget as HTMLElement;
        // Let the primitive finish its focus handler before dismissing pointer focus.
        queueMicrotask(() => {
          if (element.matches(":focus:not(:focus-visible)")) interaction.close();
        });
      },
      onClick(event: MouseEvent) {
        if (event.detail > 0) interaction.close();
      },
      onMouseleave(event: MouseEvent) {
        if ((event.currentTarget as HTMLElement).matches(":focus:not(:focus-visible)")) interaction.close();
      },
    }), slots);
  },
}) as unknown as typeof TooltipTrigger;

export const TooltipSurface = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    const replaced = inject(tooltipReplaced, undefined);
    return () => h(AnimatedTooltipSurface, {
      ...attrs,
      "data-ui-tooltip-replaced": replaced?.value ? "" : undefined,
    }, slots);
  },
}) as unknown as typeof TooltipContent;

type TooltipInstance = InstanceType<typeof TooltipRoot>;
type TooltipWithText = new () => Omit<TooltipInstance, "$props" | "$slots" | "$emit"> & {
  $props: ReplaceEventListeners<TooltipInstance["$props"], OverlayRootListeners | "onAnchorPositioned", OverlayEvents & {
    "anchorPositioned": [context: ValueEventContext<HTMLElement>];
  }> & { text?: string };
  $slots: TooltipInstance["$slots"] & { trigger?: (state: TooltipRootSlotProps) => VNodeChild };
};

type SetReplaced = (replaced: boolean) => void;
const recentMembers = new WeakMap<TooltipGroup, SetReplaced>();
interface PointerTooltip {
  close(): void;
  replace: SetReplaced;
}
const recentPointerTooltips = new WeakMap<Document, PointerTooltip>();

const TooltipInteraction = defineComponent({
  props: {
    group: Object as PropType<TooltipGroup>,
    open: Boolean,
    inputMethod: { type: String as PropType<TooltipRootSlotProps["inputMethod"]>, required: true },
    setReplaced: { type: Function as PropType<SetReplaced>, required: true },
    requestClose: { type: Function as PropType<() => void>, required: true },
  },
  setup(props, { slots }) {
    let ownerDocument: Document | undefined;
    const pointerTooltip: PointerTooltip = {
      close() {
        if (props.open && props.inputMethod === "pointer") props.requestClose();
      },
      replace(value) {
        if (!props.open || props.inputMethod === "pointer") props.setReplaced(value);
      },
    };

    function releasePointerTooltip() {
      if (ownerDocument && recentPointerTooltips.get(ownerDocument) === pointerTooltip) recentPointerTooltips.delete(ownerDocument);
    }

    provide(tooltipTriggerInteraction, {
      enter(document) {
        if (ownerDocument !== document) releasePointerTooltip();
        ownerDocument = document;
        const previous = recentPointerTooltips.get(document);
        // A neighboring trigger can be inside the previous tooltip's hover corridor.
        if (previous !== pointerTooltip) previous?.close();
      },
      close: () => props.requestClose(),
    });

    function release(group: TooltipGroup | undefined) {
      if (group && recentMembers.get(group) === props.setReplaced) recentMembers.delete(group);
    }

    watch(() => props.group, (_, previous) => release(previous), { flush: "post" });
    onBeforeUnmount(() => {
      release(props.group);
      releasePointerTooltip();
    });

    // Keep the previous member available while it exits, including after a pointer leave.
    watch([() => props.group, () => props.open, () => props.inputMethod], ([group, open, inputMethod]) => {
      if (!open) return;
      const { setReplaced } = props;
      setReplaced(false);
      if (ownerDocument && inputMethod === "pointer") {
        const previous = recentPointerTooltips.get(ownerDocument);
        recentPointerTooltips.set(ownerDocument, pointerTooltip);
        if (previous !== pointerTooltip) previous?.replace(true);
      }
      if (group) {
        const previous = recentMembers.get(group);
        recentMembers.set(group, setReplaced);
        if (previous && previous !== setReplaced) previous(true);
      }
    }, { flush: "post", immediate: true });

    return () => slots.default?.();
  },
});

export const UITooltip = defineComponent({
  name: "UITooltip",
  inheritAttrs: false,
  props: { group: Object as PropType<TooltipGroup>, text: String, openDelay: { type: Number, default: 500 } },
  setup(props, { attrs, expose, slots }) {
    const forward = forwardOverlayEvents();
    const forwardAnchor = forwardComponentEvents({ onAnchorPositioned: ["onAnchorPositioned", valueEvent<HTMLElement>] });
    const root = shallowRef<InstanceType<typeof TooltipRoot> | null>(null);
    const replaced = shallowRef(false);
    const requestClose = () => root.value?.requestClose();
    function setReplaced(value: boolean) {
      replaced.value = value;
      if (value) requestClose();
    }
    provide(tooltipReplaced, replaced);
    expose({ requestClose });

    return () => h(TooltipRoot, { ...forwardAnchor(forward(attrs)), group: props.group, openDelay: props.openDelay, ref: root }, {
      default: (state: TooltipRootSlotProps) => h(TooltipInteraction, {
        group: props.group, open: state.open, inputMethod: state.inputMethod, setReplaced, requestClose,
      }, {
        default: () => slots.default ? slots.default(state) : slots.trigger && [
          h(TooltipHoverTrigger, { asChild: true }, () => slots.trigger?.(state)),
          h(TooltipSurface, null, () => [h(TooltipArrow), props.text]),
        ],
      }),
    });
  },
}) as unknown as TooltipWithText;
