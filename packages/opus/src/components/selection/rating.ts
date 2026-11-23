import { Star } from "@lucide/vue";
import { RatingClear, RatingItem, RatingRoot, type RatingRootSlotProps } from "@sectile/vue/rating";
import { defineComponent, h, type Component, type PropType } from "vue";
import { withClearButton } from "../clear/clear-button-part";
import { clearRecipe } from "../clear/clear-recipe";
import { controlFlag } from "../clear/clearable";
import type { ClearableComponent } from "../clear/with-clearable";
import { useInputState } from "../control-attrs";

const UIRatingClear: typeof RatingClear = withClearButton(RatingClear, "평가 지우기");
type RatingInstance = InstanceType<ClearableComponent<typeof RatingRoot>>;

export const UIRating = defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  props: {
    clearLabel: String,
    label: String,
    icon: [Object, Function] as PropType<Component>,
  },
  setup(props, { attrs }) {
    const { required, editable } = useInputState({
      get required() { return controlFlag(attrs.required); },
      get disabled() { return controlFlag(attrs.disabled); },
      get readonly() { return controlFlag(attrs.readonly); },
    });
    return () => {
      const items = attrs.items as readonly string[];
      return h(RatingRoot, {
        ...attrs,
        asChild: false,
        items,
        required: required.value && editable.value,
        class: [attrs.class, clearRecipe({ placement: controlFlag(attrs.clearable) ? "inline" : undefined }).frame.class],
        ...(props.label !== undefined ? { "aria-label": props.label } : {}),
      }, {
        default: (state: RatingRootSlotProps) => {
          const children = items.map(value =>
            h(RatingItem, { key: value, value, "aria-label": value }, () =>
              h(props.icon ?? Star, { "aria-hidden": "true", focusable: "false" })));
          if (!state.clearable || !state.value || state.disabled || state.readonly) return children;
          return [...children, h(UIRatingClear, { "aria-label": props.clearLabel })];
        },
      });
    };
  },
}) as unknown as new () => Omit<RatingInstance, "$props" | "$slots"> & {
  $props: Omit<RatingInstance["$props"], "asChild"> & { label?: string; icon?: Component };
};
