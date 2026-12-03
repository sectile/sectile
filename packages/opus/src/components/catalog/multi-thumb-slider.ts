import {
  MultiThumbSliderRange, MultiThumbSliderRoot, MultiThumbSliderTrack,
  type MultiThumbSliderRootProps,
  type MultiThumbSliderRootSlotProps,
} from "@sectile/vue/multi-thumb-slider";
import { useHostDirection } from "@sectile/vue/host-provider";
import { defineComponent, h, type PropType } from "vue";
import { controlFlag } from "../control-attrs"
import { controlRecipe, controlSizeProp, type WithControlSize } from "../control-recipes";
import { withPolicyProps, type WithPolicyProps } from "../policy-props";
import UIMultiThumbSliderThumb from "./UIMultiThumbSliderThumb.vue";

type SizedMultiThumbSlider = WithControlSize<typeof MultiThumbSliderRoot>;

const MultiThumbSliderComposition = defineComponent({
  name: "UIMultiThumbSlider",
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  props: {
    thumbs: { type: Array as PropType<MultiThumbSliderRootProps["thumbs"]>, required: true },
    direction: String as PropType<MultiThumbSliderRootProps["direction"]>,
    size: controlSizeProp,
    policies: Object as PropType<MultiThumbSliderRootProps["policies"]>,
    getThumbLabel: Function as PropType<MultiThumbSliderRootProps["getThumbLabel"]>,
    formatValue: Function as PropType<MultiThumbSliderRootProps["formatValue"]>,
  },
  setup(props, { attrs, slots }) {
    const hostDirection = useHostDirection();
    const getThumbLabel = (id: string) => props.getThumbLabel?.(id) ?? id;
    const formatValue = (value: string, id: string) => props.formatValue?.(value, id) ?? value;

    return () => {
      const direction = props.direction ?? (attrs.dir === "rtl" || attrs.dir === "ltr" ? attrs.dir : hostDirection.value);
      return h(MultiThumbSliderRoot, {
        ...attrs,
        ...(props.size && controlRecipe({ size: props.size }).root),
        direction,
        dir: direction,
        thumbs: props.thumbs,
        policies: props.policies,
        getThumbLabel: props.getThumbLabel && getThumbLabel,
        formatValue: props.formatValue && formatValue,
      }, Object.hasOwn(slots, "default") || controlFlag(attrs.asChild ?? attrs["as-child"]) ? slots : {
        default: (state: MultiThumbSliderRootSlotProps) => [
          h(MultiThumbSliderTrack, null, () => [
            h(MultiThumbSliderRange),
            ...props.thumbs.map(value => h(UIMultiThumbSliderThumb, { key: value, value })),
          ]),
          h("output", state.values.map((value, index) => formatValue(value, props.thumbs[index])).join(" – ")),
        ],
      });
    };
  },
}) as unknown as SizedMultiThumbSlider;
const multiThumbSliderPolicyProps = { minGap: true, allowCross: ["allowCross", true] } as const;
export const UIMultiThumbSlider: WithPolicyProps<SizedMultiThumbSlider, typeof multiThumbSliderPolicyProps> =
  withPolicyProps(MultiThumbSliderComposition, multiThumbSliderPolicyProps);
