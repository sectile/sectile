import { Fragment, TransitionGroup, defineComponent, h, type VNode, type VNodeArrayChildren } from 'vue'

interface KeyScan {
  keys: unknown[]
  index: number
  changed: boolean
}

function scan(children: VNodeArrayChildren, state: KeyScan): void {
  for (const child of children) {
    if (Array.isArray(child)) scan(child, state)
    else if (typeof child === 'object' && child !== null && 'type' in child) {
      const node = child as VNode
      if (node.type === Fragment) {
        if (Array.isArray(node.children)) scan(node.children, state)
        continue
      }
      if (state.keys[state.index] !== node.key) state.changed = true
      state.keys[state.index] = node.key
      state.index += 1
    }
  }
}

/**
 * A TransitionGroup that animates a move only after the keyed sequence changed.
 *
 * Vue measures every child on every update and plays the move transition for any child whose position
 * differs, so a reflow (a resized container, a row that wraps, content above that grew) plays as a move
 * and items fly in from their old screen position. Here an update that keeps the same keys in the same
 * order asks for a move class that no stylesheet defines, which Vue skips; adding, removing or reordering
 * keeps the `<name>-move` transition. The rest of the API is TransitionGroup's.
 */
export const OrderedTransitionGroup = defineComponent({
  name: 'OrderedTransitionGroup',
  inheritAttrs: false,
  props: { name: { type: String, required: true } },
  setup(props, { attrs, slots }) {
    const keys: unknown[] = []
    return () => {
      const children = slots['default']?.() ?? []
      const state: KeyScan = { keys, index: 0, changed: false }
      scan(children, state)
      if (state.index !== keys.length) {
        state.changed = true
        keys.length = state.index
      }
      return h(
        TransitionGroup,
        { ...attrs, name: props.name, ...(state.changed ? {} : { moveClass: `${props.name}-reflow` }) },
        { default: () => children },
      )
    }
  },
})
