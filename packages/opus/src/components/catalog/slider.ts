import { useHostDirection } from "@sectile/vue/host-provider";
import { SliderRange, SliderRoot, SliderThumb, SliderTrack, type SliderRootProps } from "@sectile/vue/slider";
import { defineComponent, h, type PropType } from "vue";
import { controlFlag } from "../control-attrs";
import { controlRecipe, controlSizeProp, type WithControlSize } from "../control-recipes";

export const UISlider = defineComponent({
  name: "UISlider",
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  props: {
    direction: String as PropType<SliderRootProps["direction"]>,
    size: controlSizeProp,
  },
  setup(props, { attrs, slots }) {
    const hostDirection = useHostDirection();
    return () => {
      const direction = props.direction ?? (attrs.dir === "rtl" || attrs.dir === "ltr" ? attrs.dir : hostDirection.value);
      const bindings = { ...attrs, ...(props.size ? controlRecipe({ size: props.size }).root : {}), direction, dir: direction };
      return h(SliderRoot, bindings, slots.default || controlFlag(attrs.asChild ?? attrs["as-child"]) ? slots : {
        default: () => h(SliderTrack, null, () => [h(SliderRange), h(SliderThumb)]),
      });
    };
  },
}) as unknown as WithControlSize<typeof SliderRoot>;
