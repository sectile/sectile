import { defineComponent, h, type Component } from "vue";
import UIButton, { type UIButtonProps } from "../button/UIButton.vue";
import { controlRecipe, controlSizeProp, type WithControlSize } from "../control-recipes";

export function iconButtonPart<Part extends Component>(
  Part: Part,
  Icon: Component,
  label: string,
  variant: UIButtonProps["variant"] = "outline",
): WithControlSize<Part> {
  return defineComponent({
    inheritAttrs: false,
    props: { size: controlSizeProp },
    setup(props, { attrs, slots }) {
      return () => {
        const asChild = attrs.asChild || attrs["as-child"] === "" || attrs["as-child"];
        if (attrs.as || asChild || slots.default) {
          return h(Part, { ...attrs, ...(!asChild && props.size && controlRecipe({ size: props.size }).root) }, slots);
        }
        return h(Part, { "aria-label": label, ...attrs, asChild: true }, {
          default: () => h(UIButton, { variant, size: props.size ?? "sm", icon: Icon }),
        });
      };
    },
  }) as unknown as WithControlSize<Part>;
}
