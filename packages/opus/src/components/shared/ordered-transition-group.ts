import { Fragment, TransitionGroup, defineComponent, h, type VNode, type VNodeArrayChildren } from 'vue'
import { clientRectToLocal, elementPositioningFrame } from '../../utils/element-geometry'
import { prefersReducedMotion } from '../../utils/reduced-motion'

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

// The box is explicit, so a percentage maximum must not apply: the group shrinks around the items that
// stay (to nothing when the last one leaves), and 100% of that would squeeze the leaving item.
type Box = Pick<CSSStyleDeclaration, 'top' | 'left' | 'width' | 'height' | 'maxWidth' | 'maxHeight'>

/**
 * A TransitionGroup that moves its items only for a change of the items themselves.
 *
 * Vue measures every child on every update and plays the move transition for any child whose position
 * differs, so a reflow (a resized container, a row that wraps, content above that grew) plays as a move
 * and items fly in from their old screen position. Here an update that keeps the same keys in the same
 * order asks for a move class that no stylesheet defines, which Vue skips; adding, removing or reordering
 * keeps the `<name>-move` transition.
 *
 * A removed item stays in the flow until its leave transition ends, so the items after it would jump into
 * place at that moment, after the move had a chance to play. With `pin` the leaving item is taken out of
 * the flow at the position it had, and the others start to move at once. The container must be positioned,
 * and the leave-active class must give the item `position: absolute`. The rest of the API is TransitionGroup's.
 */
export const OrderedTransitionGroup = defineComponent({
  name: 'OrderedTransitionGroup',
  inheritAttrs: false,
  props: {
    name: { type: String, required: true },
    pin: { type: Boolean, default: false },
  },
  setup(props, { attrs, slots }) {
    const keys: unknown[] = []
    let departingBoxes: Map<Element, Box> | undefined
    function pinLeaving(element: Element) {
      const group = element.parentElement
      if (!group || !element.ownerDocument.defaultView || prefersReducedMotion(element.ownerDocument)) return
      if (!departingBoxes) {
        // Read every position before the first exit changes the layout of the others.
        const frame = elementPositioningFrame(group)
        if (!frame) return
        departingBoxes = new Map(Array.from(group.children, child => {
          const { x, y, width, height } = clientRectToLocal(frame, child.getBoundingClientRect())
          return [child, {
            top: `${y}px`, left: `${x}px`, width: `${width}px`, height: `${height}px`, maxWidth: 'none', maxHeight: 'none',
          }]
        }))
        queueMicrotask(() => { departingBoxes = undefined })
      }
      Object.assign((element as HTMLElement).style, departingBoxes.get(element))
    }
    function beforeLeave(element: Element) {
      const listener = attrs['onBeforeLeave']
      for (const call of Array.isArray(listener) ? listener : [listener]) {
        if (typeof call === 'function') call(element)
      }
      if (props.pin) pinLeaving(element)
    }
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
        {
          ...attrs,
          name: props.name,
          ...(state.changed ? {} : { moveClass: `${props.name}-reflow` }),
          onBeforeLeave: beforeLeave,
        },
        { default: () => children },
      )
    }
  },
})
