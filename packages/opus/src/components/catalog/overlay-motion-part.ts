import { defineComponent, h, mergeProps, shallowRef, withDirectives, type Component, type ObjectDirective } from "vue";
import { usesAsChild } from "../control-attrs"
import { useOverlayLayoutMotion } from "./overlay-layout-motion";
import { roleAttributes } from "../../style/style-roles";
import OverlayPanelSections from "./OverlayPanelSections.vue";
import { useOverlayOwnerStyle } from "./overlay-layer-style";

export function withAnimatedOverlayPart<Part extends Component>(
  part: Part,
  { frame = true, trackAnchor = true, compress = false, panel = false }: {
    frame?: boolean; trackAnchor?: boolean; compress?: boolean; panel?: boolean;
  } = {},
): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const ownerStyle = useOverlayOwnerStyle();
      const positioner = shallowRef<HTMLElement>();
      const display = shallowRef<HTMLElement>();
      const bind: ObjectDirective<HTMLElement> = {
        mounted(element) { positioner.value = element; },
        beforeUnmount(element) { if (positioner.value === element) positioner.value = undefined; },
      };
      useOverlayLayoutMotion(() => positioner.value, () => frame ? display.value : positioner.value, {
        trackAnchor, animateSize: frame, compress,
      });
      return () => {
        const styled = frame ? mergeProps({ style: ownerStyle.value }, attrs) : attrs;
        if (usesAsChild(attrs)) return h(part, styled, slots);
        const { panelClose, ...contentSlots } = slots;
        const bindings = frame ? { ...styled, "data-ui-overlay-positioner": "" } : styled;
        return withDirectives(h(part, bindings, frame ? {
          ...contentSlots,
          default: (state: unknown) => h("div", {
            ...roleAttributes("overlay-surface", "root"), ref: display,
            class: ["ui-overlay-part-frame", panel && "ui-overlay-part-frame--panel"],
          }, panel ? [h(OverlayPanelSections, null, {
            default: () => slots.default?.(state),
            ...(panelClose ? { close: panelClose } : {}),
            ...(slots.actions ? { footer: () => h("div", { class: "ui-overlay-panel-sections__actions" }, slots.actions?.(state)) } : {}),
          })] : slots.default?.(state)),
        } : slots), [[bind]]);
      };
    },
  }) as unknown as Part;
}
