import { computed, nextTick, onScopeDispose, watch, type Ref } from 'vue'

/** Keep the rendered target through exit. A null request releases it. */
export function useRetainedOverlayTarget<T>(read: () => T | null | undefined, available?: (target: T) => boolean) {
  return computed<T | undefined>(previous => {
    const next = read()
    if (next === null) return
    const target = next ?? previous
    if (target !== undefined && (available?.(target) ?? true)) return target
    return undefined
  })
}

/** Move focus into a panel once its positioner shows it; a closed panel cancels the request. */
export function usePanelFocus(open: Readonly<Ref<boolean>>) {
  let focusRequest = 0
  let pendingFocus: MutationObserver | undefined

  function cancelFocus() {
    focusRequest++
    pendingFocus?.disconnect()
    pendingFocus = undefined
  }

  function focusPanel(resolve: () => HTMLElement | null | undefined, target?: (panel: HTMLElement) => HTMLElement | null) {
    cancelFocus()
    const request = focusRequest
    void nextTick(() => {
      if (request !== focusRequest || !open.value) return
      const panel = resolve()
      const view = panel?.ownerDocument.defaultView
      if (!panel || !view) return

      function focusWhenVisible() {
        if (!panel?.isConnected || panel.hidden || panel.inert || view?.getComputedStyle(panel).visibility === 'hidden') return
        cancelFocus()
        const focused = target?.(panel) ?? panel
        focused.focus({ preventScroll: true })
      }

      // The positioner keeps an opening surface invisible until it can place it.
      pendingFocus = new view.MutationObserver(focusWhenVisible)
      pendingFocus.observe(panel, { attributeFilter: ['style', 'hidden', 'inert'] })
      focusWhenVisible()
    })
  }

  watch(open, visible => { if (!visible) cancelFocus() }, { flush: 'sync' })
  onScopeDispose(cancelFocus)
  return { focusPanel }
}
