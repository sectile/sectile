import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useActionBinding, type ActionSource } from '../headless/action-binding'
import { overlayRuntime, useOverlay, type OverlayController, type OverlayPort } from './overlay.controller'

export interface ControlledOverlayOptions {
  /** Whether the panel should be open. It opens as soon as it can and stays until this says otherwise. */
  readonly open: MaybeRefOrGetter<boolean>
  /** Asks the owner of `open` for a change the user made: the trigger, Escape, the close button and the like. */
  readonly requestChange: (open: boolean) => void
}

/** The `controller` of a panel whose open state belongs to something else. */
export interface ControlledOverlay extends Pick<OverlayController<undefined, undefined>, 'open' | typeof overlayRuntime> {
  /** Asks the owner to close. Resolves after the exit, or at once while the owner has not agreed. */
  close(): Promise<void>
}

/** Lets a panel follow an open state that belongs to something else, such as a native process or a shared store. */
export function useControlledOverlay({ open, requestChange }: ControlledOverlayOptions): ControlledOverlay {
  const overlay = useOverlay()
  const runtime = overlay[overlayRuntime]
  const port = shallowRef<OverlayPort>()
  let stopWaiting: (() => void) | undefined
  let asked: { readonly source: ActionSource | undefined; readonly focused: Element | null } | undefined
  let presented = false

  function follow() {
    stopWaiting?.()
    stopWaiting = undefined
    const active = overlay.open.value || overlay.pending.value
    if (!toValue(open)) {
      if (active) void overlay.close()
      return
    }
    const display = port.value
    if (active || !display) return
    // A panel that is leaving takes the request and judges after its exit whether it can open.
    if (!runtime.view.value.ready && !display.available()) {
      stopWaiting = whenAvailable(display)
      return
    }
    // Focus that has moved on since the trigger asked is where it belongs after closing.
    const source = asked?.focused === document.activeElement ? asked?.source : undefined
    asked = undefined
    presented = false
    void overlay.requestOpen(undefined, source).then(({ status }) => {
      // A panel that hides its own trigger by opening would come and go for ever.
      if (status === 'canceled' && !presented) follow()
    })
  }

  /** A trigger appears, or can be used again, without telling Vue. One that is not rendered yet registers itself. */
  function whenAvailable(display: OverlayPort) {
    const anchors = display.anchors().filter(anchor => anchor instanceof HTMLElement)
    if (!anchors.length) return
    const check = () => { if (display.available()) follow() }
    const size = new ResizeObserver(check), attributes = new MutationObserver(check)
    for (const anchor of anchors) {
      size.observe(anchor)
      for (let element: HTMLElement | null = anchor; element; element = element.parentElement) {
        attributes.observe(element, { attributeFilter: ['class', 'style', 'hidden', 'inert', 'disabled', 'aria-disabled'] })
      }
    }
    return () => { size.disconnect(); attributes.disconnect() }
  }

  watch(overlay.open, () => { presented = true }, { flush: 'sync' })
  watch(() => [toValue(open), runtime.available.value, port.value?.anchors()], follow, { flush: 'sync', immediate: true })
  if (getCurrentScope()) onScopeDispose(() => stopWaiting?.())

  return {
    open: overlay.open,
    close() {
      requestChange(false)
      return toValue(open) ? Promise.resolve() : overlay.close()
    },
    [overlayRuntime]: {
      ...runtime,
      trigger: useActionBinding({
        pending: false,
        invoke(source) {
          asked = { source, focused: document.activeElement }
          requestChange(true)
        },
      }),
      attach(display) {
        const detach = runtime.attach(display)
        if (!detach) return
        port.value = display
        return () => {
          port.value = undefined
          detach()
        }
      },
    },
  }
}
