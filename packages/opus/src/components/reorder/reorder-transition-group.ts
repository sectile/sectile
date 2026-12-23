import {
  Comment, Fragment, TransitionGroup, defineComponent, h, normalizeStyle, shallowRef,
  type PropType, type ShallowRef, type VNode, type VNodeArrayChildren,
} from 'vue'

type Items = ReadonlyMap<PropertyKey, VNode>

/** Renders the current content of one item, so an item updates without its group. */
const ReorderTransitionItem = defineComponent({
  name: 'ReorderTransitionItem',
  props: {
    id: { type: [String, Number, Symbol] as PropType<PropertyKey>, required: true },
    items: { type: Object as PropType<Readonly<ShallowRef<Items>>>, required: true },
  },
  setup(props) {
    let node: VNode | undefined
    return () => node = props.items.value.get(props.id) ?? node
  },
})

/** Collects the keyed items in order. Returns false when an item has no key of its own. */
function collect(children: VNodeArrayChildren, items: Map<PropertyKey, VNode>): boolean {
  for (const child of children) {
    if (Array.isArray(child)) {
      if (!collect(child, items)) return false
    } else if (typeof child === 'object' && child !== null) {
      const node = child as VNode
      if (node.type === Comment) continue
      if (node.type === Fragment) {
        if (!Array.isArray(node.children) || !collect(node.children, items)) return false
      } else if (node.key === null || items.has(node.key)) return false
      else items.set(node.key, node)
    } else if (child !== null && child !== undefined && typeof child !== 'boolean') return false
  }
  return true
}

function sameValues(previous: Record<string, unknown>, next: Record<string, unknown>): boolean {
  const names = Object.keys(next)
  return names.length === Object.keys(previous).length &&
    names.every(name => name in previous && Object.is(previous[name], next[name]))
}

function sameStyle(previous: unknown, next: unknown): boolean {
  if (Object.is(previous, next)) return true
  const [before, after] = [normalizeStyle(previous), normalizeStyle(next)]
  return typeof before === 'object' && typeof after === 'object' && sameValues(before, after)
}

/**
 * A TransitionGroup for the items of a reorder.
 *
 * A drag updates the items on every pointer move, and each update of a TransitionGroup inserts a hidden
 * copy of the first item to read its transition and measures every item, which restyles the list on every
 * frame. Here the group updates only when the order of its items or its own attributes change; any other
 * update goes to the items alone. The rest of the API is TransitionGroup's.
 */
export const ReorderTransitionGroup = defineComponent({
  name: 'ReorderTransitionGroup',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    const items = shallowRef<Items>(new Map())
    const order = shallowRef<readonly PropertyKey[]>([])
    let ids: readonly PropertyKey[] = order.value
    // The order is reactive, so a stable slot lets Vue skip the group for every other update.
    const itemSlots = {
      $stable: true,
      default: () => order.value.map(id => h(ReorderTransitionItem, { key: id, id, items })),
    }
    let groupAttrs: Record<string, unknown> = {}
    const listeners = new Map<string, (...values: unknown[]) => unknown>()

    // An as-child parent composes a new listener on each render. One function per event calls the current
    // listener. A transition hook that takes `done` keeps its own function, because Vue reads its length.
    function groupAttributes(): Record<string, unknown> {
      const result: Record<string, unknown> = { ...attrs }
      for (const name of Object.keys(result)) {
        const value = result[name]
        if (!/^on[A-Z]/.test(name) || typeof value !== 'function' || value.length > 1) continue
        let listener = listeners.get(name)
        if (!listener) {
          listener = (...values) => {
            const latest = attrs[name]
            return typeof latest === 'function' ? latest(...values) : undefined
          }
          listeners.set(name, listener)
        }
        result[name] = listener
      }
      return result
    }

    return () => {
      const children = slots['default']?.() ?? []
      const next = new Map<PropertyKey, VNode>()
      if (!collect(children, next)) return h(TransitionGroup, attrs, { default: () => children })
      items.value = next
      const nextIds = [...next.keys()]
      if (nextIds.length !== ids.length || nextIds.some((id, index) => id !== ids[index])) order.value = ids = nextIds
      const nextAttrs = groupAttributes()
      const { style, ...rest } = nextAttrs
      const { style: groupStyle, ...groupRest } = groupAttrs
      if (!sameValues(groupRest, rest) || !sameStyle(groupStyle, style)) groupAttrs = nextAttrs
      return h(TransitionGroup, groupAttrs, itemSlots)
    }
  },
})
