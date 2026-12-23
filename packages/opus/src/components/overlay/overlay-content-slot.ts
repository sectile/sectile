import { defineComponent, h, type Component, type PropType } from 'vue'

export function withOverlayContentSlot(part: Component) {
  return defineComponent({
    inheritAttrs: false,
    props: { adoptedSlot: Function as PropType<(() => unknown) | undefined> },
    setup(props, { attrs, slots }) {
      // Vue's <slot> adds a fragment anchor. Pass the consumer's slot directly
      // when the native part needs to adopt its single element.
      return () => h(part, attrs, props.adoptedSlot ? { default: props.adoptedSlot } : slots)
    },
  })
}
