import { useHostLayerParent } from "@sectile/vue/host-provider";
import { computed, defineComponent, h, inject, mergeProps, provide, type Component, type InjectionKey, type Ref } from "vue";

const layerOrder: InjectionKey<Readonly<Ref<number | undefined>>> = Symbol("overlay-layer-order");

export const OverlayLayerScope = defineComponent({
  props: { order: Number },
  setup(props, { slots }) {
    provide(layerOrder, computed(() => props.order));
    return () => slots.default?.();
  },
});

function layerStyle(order: number | null | undefined) {
  // Each generation reserves paint positions for its backdrop, panel and anchored popups.
  return order == null ? undefined : { "--ui-overlay-layer-offset": 3 * order };
}

export function useOverlayLayerStyle() {
  const order = inject(layerOrder, undefined);
  return computed(() => layerStyle(order?.value));
}

export function useOverlayOwnerStyle() {
  const owner = useHostLayerParent();
  return computed(() => layerStyle(owner?.presentation.value?.order));
}

export function withOverlayLayerPart<Part extends Component>(part: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const style = useOverlayLayerStyle();
      return () => h(part, mergeProps({ style: style.value }, attrs), slots);
    },
  }) as unknown as Part;
}
