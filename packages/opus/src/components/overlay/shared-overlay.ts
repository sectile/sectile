import { computed, nextTick, onScopeDispose, shallowRef, watch, type Ref } from 'vue'

export interface SharedOverlayTarget<Value> {
  /** Content associated with the active trigger. */
  readonly value: Value
  /** Element used to position the overlay and restore focus. */
  readonly element: HTMLElement
}

export interface SharedOverlayController<Value> {
  /** Whether the panel is open. */
  readonly open: Readonly<Ref<boolean>>
  /** The most recent target, retained while the panel closes. */
  readonly active: Readonly<Ref<SharedOverlayTarget<Value> | undefined>>
  /** The most recent target's element, ready to pass to a positioner. */
  readonly anchor: Readonly<Ref<HTMLElement | undefined>>
  /** Open the panel or switch its target while open. Returns false for an unavailable trigger. */
  activate(value: Value, element: HTMLElement): boolean
  /** Close the panel and keep its content available for the exit transition. */
  close(): void
  /** Close the panel and release its content and anchor. */
  reset(): void
  /** Move focus to the mounted panel or a chosen descendant when the panel becomes visible. */
  focusPanel(resolve: () => HTMLElement | null | undefined, target?: (panel: HTMLElement) => HTMLElement | null): void
}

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
  return { focusPanel, cancelFocus }
}

/** Share one panel across triggers, retaining its last value and anchor through exit. */
export function useSharedOverlay<Value>(options: { readonly open?: Ref<boolean> } = {}): SharedOverlayController<Value> {
  const open = options.open ?? shallowRef(false)
  const selection = shallowRef<SharedOverlayTarget<Value>>()
  const anchor = computed(() => selection.value?.element)
  const { focusPanel, cancelFocus } = usePanelFocus(open)

  function activate(value: Value, element: HTMLElement) {
    if (!element.isConnected || element.closest('[hidden], [inert]')
      || element.matches(":disabled, [aria-disabled='true']")) return false
    if (selection.value?.element !== element || !Object.is(selection.value?.value, value)) {
      cancelFocus()
      selection.value = { value, element }
    }
    open.value = true
    return true
  }

  function close() {
    open.value = false
    cancelFocus()
  }

  function reset() {
    close()
    selection.value = undefined
  }

  return {
    active: computed(() => selection.value),
    anchor,
    open: computed(() => open.value),
    activate,
    close,
    reset,
    focusPanel,
  }
}
