import { defineComponent, h, mergeProps, type Component, type PropType } from 'vue'
import { useOverlayLayerStyle } from './overlay-layer.style'

export function withOverlayContentSlot(part: Component) {
  return defineComponent({
    inheritAttrs: false,
    props: { adoptedSlot: Function as PropType<(() => unknown) | undefined> },
    setup(props, { attrs, slots }) {
      const style = useOverlayLayerStyle()
      // Vue's <slot> adds a fragment anchor. Pass the consumer's slot directly
      // when the native part needs to adopt its single element.
      return () => h(part, mergeProps({ style: style.value }, attrs), props.adoptedSlot ? { default: props.adoptedSlot } : slots)
    },
  })
}
