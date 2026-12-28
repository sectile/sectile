import { defineComponent, getCurrentInstance, h, nextTick, onMounted, shallowRef, type Component } from 'vue'

const controls = 'a[href],button,input,select,textarea,summary,[tabindex]'

/**
 * A part that a component fetches when it uses it, once it has appeared.
 *
 * Until then `waiting` is drawn with the same props and slots. It shows the same content at the same size, so nothing
 * moves when the part takes its place, and it has the same controls in the same order, so the one with the focus keeps
 * it. When the part cannot be fetched, `waiting` stays and the application's error handler hears of it.
 */
export function laterPart<Part extends Component>(load: () => Promise<{ readonly default: Part }>, waiting: Component): Part {
  let loaded: Part | undefined
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const instance = getCurrentInstance()!
      // The markup of a server is taken over as it was drawn there, which is without the part.
      const part = shallowRef(instance.vnode.el === null ? loaded : undefined)
      onMounted(async () => {
        if (part.value !== undefined) return
        loaded ??= (await load()).default
        const host = (instance.vnode.el as Node | null)?.parentElement
        const focused = host?.ownerDocument.activeElement
        const place = focused ? Array.from(host.querySelectorAll(controls)).indexOf(focused) : -1
        part.value = loaded
        if (!host || place < 0) return
        await nextTick()
        // A browser takes the focus from an element that is removed. One that was beside the part still has it.
        if (host.ownerDocument.activeElement !== host.ownerDocument.body) return
        host.querySelectorAll<HTMLElement>(controls)[place]?.focus({ preventScroll: true })
      })
      return () => h(part.value ?? waiting, attrs, slots)
    },
  }) as Component as Part
}
