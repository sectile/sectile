import { Star } from "@lucide/vue";
import { RatingItem, RatingRoot } from "@sectile/vue/rating";
import { defineComponent, h, type Component, type PropType } from "vue";
import { controlFlag, useInputState } from "../shared/control.attributes";
import { controlRecipe, controlSizeProp, type ControlSize } from "../shared/control.style";

type RatingInstance = InstanceType<typeof RatingRoot>;

export const UIRating = defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  props: {
    label: String,
    size: controlSizeProp,
    icon: [Object, Function] as PropType<Component>,
  },
  setup(props, { attrs }) {
    const { required, editable } = useInputState({
      get required() { return controlFlag(attrs.required); },
      get disabled() { return controlFlag(attrs.disabled); },
      get readonly() { return controlFlag(attrs.readonly); },
    });
    return () => {
      const { clearable: _clearable, clearLabel: _clearLabel, "clear-label": _clearLabelAttr, ...rootAttrs } = attrs;
      const items = rootAttrs.items as readonly string[];
      return h(RatingRoot, {
        ...rootAttrs,
        ...(props.size && controlRecipe({ size: props.size }).root),
        asChild: false,
        items,
        required: required.value && editable.value,
        ...(props.label !== undefined ? { "aria-label": props.label } : {}),
      }, {
        default: () => items.map(value =>
          h(RatingItem, { key: value, value, "aria-label": value }, () =>
            h(props.icon ?? Star, { "aria-hidden": "true", focusable: "false" }))),
      });
    };
  },
}) as unknown as new () => Omit<RatingInstance, "$props" | "$slots"> & {
  $props: Omit<RatingInstance["$props"], "asChild" | "clearable"> & { label?: string; icon?: Component; size?: ControlSize };
};
