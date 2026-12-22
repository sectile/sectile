import { shallowRef, watch } from 'vue'

/** True from the moment a shown panel closes until it is hidden or opens again. */
export function useClosing(panel: () => HTMLElement | undefined) {
  const closing = shallowRef(false)
  watch(panel, (element, _, onCleanup) => {
    const update = () => { closing.value = element?.dataset['state'] === 'closed' && !element.hidden }
    update()
    const Observer = element?.ownerDocument.defaultView?.MutationObserver
    if (!element || !Observer) return
    const observer = new Observer(update)
    observer.observe(element, { attributeFilter: ['data-state', 'hidden'] })
    onCleanup(() => observer.disconnect())
  }, { flush: 'post' })
  return closing
}

/** Follow the panel's own presence so content remains available through its exit. */
export function useExitContent(enabled: () => boolean, panel: () => HTMLElement | undefined) {
  const visible = shallowRef(false)
  watch(() => enabled() ? panel() : undefined, (element, _, onCleanup) => {
    const update = () => { visible.value = Boolean(element && !element.hidden) }
    update()
    const Observer = element?.ownerDocument.defaultView?.MutationObserver
    if (!element || !Observer) return
    const observer = new Observer(update)
    observer.observe(element, { attributeFilter: ['hidden'] })
    onCleanup(() => observer.disconnect())
  }, { flush: 'post' })

  return (active: boolean) => !enabled() || active || visible.value
}
