import { defineComponent, h, type Component } from "vue";
import UIButton, { type UIButtonProps } from "./UIButton.vue";
import { hasCustomControlContent, usesAsChild } from "../shared/control.attributes";
import { useLabelLanguage, type LocalizedLabel } from "../shared/control-labels";
import { controlRecipe, controlSizeProp, type WithControlSize } from "../shared/control.style";

export function iconButtonPart<Part extends Component>(
  Part: Part,
  Icon: Component,
  labels: LocalizedLabel,
  appearance: Pick<UIButtonProps, "variant" | "layout"> = { variant: "outline" },
): WithControlSize<Part> {
  return defineComponent({
    inheritAttrs: false,
    props: { size: controlSizeProp },
    setup(props, { attrs, slots }) {
      const language = useLabelLanguage("ko");
      return () => {
        if (attrs.as || hasCustomControlContent(attrs, slots)) {
          return h(Part, { ...attrs, ...(!usesAsChild(attrs) && props.size && controlRecipe({ size: props.size }).root) }, slots);
        }
        return h(Part, { "aria-label": labels[language.value], ...attrs, asChild: true }, {
          default: () => h(UIButton, { ...appearance, size: props.size ?? "sm", icon: Icon }),
        });
      };
    },
  }) as unknown as WithControlSize<Part>;
}
