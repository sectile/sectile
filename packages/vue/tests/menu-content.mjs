import { h } from 'vue'

/** A popup menu's Content with its List already around the default slot, for cases not about that split. */
export function withList(Content, List) {
  const Composed = (_props, { attrs, slots }) => h(Content, attrs, {
    default: state => h(List, null, { default: () => slots.default?.(state) }),
  })
  Composed.inheritAttrs = false
  return Composed
}
