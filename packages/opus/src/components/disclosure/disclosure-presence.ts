import { watch, type InjectionKey } from 'vue'

export const disclosureUnmountOnExit: InjectionKey<() => boolean> = Symbol('disclosureUnmountOnExit')

export function trackExpandableSize(panel: () => HTMLElement | undefined) {
  watch(panel, (element, _, onCleanup) => {
    const Observer = element?.ownerDocument.defaultView?.ResizeObserver
    if (!element || !Observer) return

    // Follow the rendered track, including when CSS shortens a reversed transition.
    const observer = new Observer(entries => {
      const entry = entries[0]!
      const blockSize = entry.contentBoxSize?.[0]?.blockSize ?? entry.contentRect.height
      element.toggleAttribute('data-opus-expandable-sized', blockSize > 0)
    })
    observer.observe(element)
    onCleanup(() => {
      observer.disconnect()
      element.removeAttribute('data-opus-expandable-sized')
    })
  }, { flush: 'post' })
}
