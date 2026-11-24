import { defineComponent, h, shallowRef, withDirectives, type Component, type ObjectDirective } from "vue";
import { controlFlag } from "../clear/clearable";
import { useOverlayLayoutMotion } from "./useOverlayLayoutMotion";
import { roleAttributes } from "../../style/style-roles";

export function withAnimatedOverlayPart<Part extends Component>(
  part: Part,
  { frame = true, trackAnchor = true, compress = false }: { frame?: boolean; trackAnchor?: boolean; compress?: boolean } = {},
): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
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
        if (controlFlag(attrs.asChild ?? attrs["as-child"])) return h(part, attrs, slots);
        const bindings = frame ? { ...attrs, "data-ui-overlay-positioner": "" } : attrs;
        return withDirectives(h(part, bindings, frame ? {
          ...slots,
          default: (state: unknown) => h("div", {
            ...roleAttributes("overlay-surface", "root"), ref: display, class: "ui-overlay-part-frame",
          }, slots.default?.(state)),
        } : slots), [[bind]]);
      };
    },
  }) as unknown as Part;
}
