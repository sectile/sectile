import { ChartDonut, ChartPie, type ChartDonutComponent } from "@sectile/vue/chart";
import { defineComponent, h, type Component } from "vue";

export const UIChartPie: ChartDonutComponent = defineComponent({
  name: "UIChartPie",
  inheritAttrs: false,
  props: {
    innerRadius: { type: Number, default: 0 },
    outerRadius: { type: Number, default: 1 },
  },
  setup(props, { attrs }) {
    return () => props.innerRadius === 0 && props.outerRadius === 1
      ? h(ChartPie as Component, attrs)
      : h(ChartDonut as Component, { ...attrs, innerRadius: props.innerRadius, outerRadius: props.outerRadius });
  },
}) as unknown as ChartDonutComponent;
