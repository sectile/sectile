import { defineComponent, h, inject, mergeProps, shallowRef, withDirectives, type Component, type InjectionKey, type ObjectDirective } from "vue";
import { usesAsChild } from "../shared/control.attributes"
import { useExitContent } from "../shared/exit-content";
import { useOverlayLayoutMotion } from "./overlay-layout.motion";
import { roleAttributes } from "../../styles/style-roles";
import OverlayPanelSections from "./OverlayPanelSections.vue";
import { useOverlayOwnerStyle } from "./overlay-layer.style";

export function withAnimatedOverlayPart<Part extends Component>(
  part: Part,
  { frame = true, animateSize = frame, trackAnchor = true, compress = false, panel = false, unmountKey, isOpen }: {
    frame?: boolean; animateSize?: boolean; trackAnchor?: boolean; compress?: boolean; panel?: boolean; unmountKey?: InjectionKey<() => boolean>;
    isOpen?: (state: unknown, attrs: Record<string, unknown>) => boolean;
  } = {},
): Part {
  return defineComponent({
    inheritAttrs: false,
    props: { unmountOnExit: { type: Boolean, default: undefined }, contentOpen: { type: Boolean, default: undefined } },
    setup(props, { attrs, slots }) {
      const ownerStyle = useOverlayOwnerStyle();
      const positioner = shallowRef<HTMLElement>();
      const display = shallowRef<HTMLElement>();
      const inherited = unmountKey && inject(unmountKey, undefined);
      const unmount = () => props.unmountOnExit ?? inherited?.() ?? false;
      const renderBody = useExitContent(unmount, () => positioner.value);
      const bodyIsPresent = (state: unknown) => renderBody(props.contentOpen ?? isOpen?.(state, attrs)
        ?? (state as { open?: boolean } | undefined)?.open ?? true);
      const bind: ObjectDirective<HTMLElement> = {
        mounted(element) { positioner.value = element; },
        beforeUnmount(element) { if (positioner.value === element) positioner.value = undefined; },
      };
      useOverlayLayoutMotion(() => positioner.value, () => frame ? display.value : positioner.value, {
        trackAnchor, animateSize, compress,
      });
      return () => {
        const styled = frame ? mergeProps({ style: ownerStyle.value }, attrs) : attrs;
        if (usesAsChild(attrs)) {
          if (!unmount()) return h(part, styled, slots);
          return withDirectives(h(part, styled, {
            ...slots,
            default: (state: unknown) => bodyIsPresent(state) ? slots.default?.(state) : h("div"),
          }), [[bind]]);
        }
        const { panelClose, ...contentSlots } = slots;
        const bindings = frame ? { ...styled, "data-ui-overlay-positioner": "" } : styled;
        return withDirectives(h(part, bindings, frame ? {
          ...contentSlots,
          default: (state: unknown) => h("div", {
            ...roleAttributes("overlay-surface", "root"), ref: display,
            class: ["ui-overlay-part-frame", panel && "ui-overlay-part-frame--panel"],
          }, !bodyIsPresent(state) ? undefined : panel ? [h(OverlayPanelSections, null, {
            default: () => slots.default?.(state),
            ...(panelClose ? { close: panelClose } : {}),
            ...(slots.actions ? { footer: () => h("div", { class: "ui-overlay-panel-sections__actions" }, slots.actions?.(state)) } : {}),
          })] : slots.default?.(state)),
        } : slots), [[bind]]);
      };
    },
  }) as unknown as Part;
}
