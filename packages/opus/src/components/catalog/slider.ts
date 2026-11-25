import { useHostDirection } from "@sectile/vue/host-provider";
import { SliderRange, SliderRoot, SliderThumb, SliderTrack, type SliderRootProps } from "@sectile/vue/slider";
import { defineComponent, h, type PropType } from "vue";
import { controlFlag } from "../clear/clearable";

export const UISlider = defineComponent({
  name: "UISlider",
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  props: { direction: String as PropType<SliderRootProps["direction"]> },
  setup(props, { attrs, slots }) {
    const hostDirection = useHostDirection();
    return () => {
      const direction = props.direction ?? (attrs.dir === "rtl" || attrs.dir === "ltr" ? attrs.dir : hostDirection.value);
      return h(SliderRoot, { ...attrs, direction, dir: direction }, slots.default || controlFlag(attrs.asChild ?? attrs["as-child"]) ? slots : {
        default: () => h(SliderTrack, null, () => [h(SliderRange), h(SliderThumb)]),
      });
    };
  },
}) as unknown as typeof SliderRoot;
