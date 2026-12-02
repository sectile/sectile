import type { PopoverRootProps } from "@sectile/vue/popover"
import { onScopeDispose, useId, type VNode } from "vue"
import { useSharedOverlay } from "./anchored-overlay"

export interface SharedOverlayPosition {
  /** Preferred side of the active trigger. */
  side?: PopoverRootProps["side"]
  /** Alignment along the active trigger's chosen side. */
  align?: PopoverRootProps["align"]
  /** Distance from the active trigger in pixels. */
  sideOffset?: number
}

export interface SharedOverlayTriggerBindings {
  "aria-controls"?: string
  "aria-describedby"?: string
  "aria-expanded"?: boolean
  "aria-haspopup"?: "dialog"
  onClick?: (event: MouseEvent) => void
  onKeydown?: (event: KeyboardEvent) => void
  onPointerenter?: (event: PointerEvent) => void
  onPointerleave?: (event: PointerEvent) => void
  onPointerdown?: (event: PointerEvent) => void
  onFocus?: (event: FocusEvent) => void
  onBlur?: (event: FocusEvent) => void
}

export interface SharedOverlaySlots {
  /** Bind trigger(value) to each trigger with a unique value. */
  default(state: { trigger(value: string): SharedOverlayTriggerBindings }): unknown
  /** Content for the active trigger value. */
  content?(state: { value: string; close(): void }): unknown
}

interface TriggerBindings extends SharedOverlayTriggerBindings {
  "data-ui-overlay-group"?: string
  onVnodeBeforeUnmount(vnode: VNode): void
}

export function useSharedOverlayTriggers(
  panel: () => HTMLElement | undefined,
  timing?: () => { openDelay: number; closeDelay: number },
) {
  const overlay = useSharedOverlay<string>()
  const groupID = useId()
  let hovered: HTMLElement | undefined
  let focused: HTMLElement | undefined
  let panelHovered = false
  let timer: ReturnType<typeof setTimeout> | undefined

  function cancelDelay() {
    clearTimeout(timer)
    timer = undefined
  }

  function schedule(action: () => void, delay: number) {
    cancelDelay()
    if (delay <= 0) action()
    else timer = setTimeout(action, delay)
  }

  function close() {
    cancelDelay()
    panelHovered = false
    overlay.close()
  }

  function scheduleClose() {
    cancelDelay()
    const anchor = overlay.anchor.value
    if (panelHovered || anchor && (hovered === anchor || focused === anchor)) return
    schedule(close, timing?.().closeDelay ?? 0)
  }

  function enterPanel() {
    panelHovered = true
    cancelDelay()
  }

  function leavePanel() {
    panelHovered = false
    scheduleClose()
  }

  function isTriggerEvent(event: Event) {
    return event.composedPath().some(node => node instanceof HTMLElement
      && node.getAttribute("data-ui-overlay-group") === groupID)
  }

  function trigger(value: string): TriggerBindings {
    function unmount(vnode: VNode) {
      const element = vnode.el
      if (hovered === element) hovered = undefined
      if (focused === element) focused = undefined
      if (overlay.anchor.value === element) {
        panelHovered = false
        cancelDelay()
        overlay.reset()
      }
    }

    const expanded = overlay.open.value && overlay.active.value?.value === value
    if (!timing) {
      function open(event: MouseEvent | KeyboardEvent, keyboard: boolean) {
        const element = event.currentTarget as HTMLElement
        if (!overlay.activate(value, element)) return
        if (keyboard) overlay.focusPanel(panel)
      }

      return {
        "aria-haspopup": "dialog",
        "aria-expanded": expanded,
        "aria-controls": expanded ? panel()?.id : undefined,
        "data-ui-overlay-group": groupID,
        onClick(event) {
          if (event.defaultPrevented) return
          if (overlay.open.value && overlay.active.value?.value === value && event.currentTarget === overlay.anchor.value) close()
          else open(event, event.detail === 0)
        },
        onKeydown(event) {
          if (event.defaultPrevented || event.key !== "ArrowDown" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
          event.preventDefault()
          open(event, true)
        },
        onVnodeBeforeUnmount: unmount,
      }
    }

    return {
      "aria-describedby": expanded ? panel()?.id : undefined,
      onPointerenter(event) {
        if (event.pointerType === "touch") return
        const element = event.currentTarget as HTMLElement
        if (element.matches(":disabled, [aria-disabled='true']")) return
        hovered = element
        schedule(() => { overlay.activate(value, element) }, overlay.open.value ? 0 : timing().openDelay)
      },
      onPointerleave(event) {
        if (event.currentTarget !== hovered) return
        hovered = undefined
        scheduleClose()
      },
      onPointerdown: close,
      onFocus(event) {
        const element = event.currentTarget as HTMLElement
        if (!element.matches(":focus-visible")) return
        cancelDelay()
        if (overlay.activate(value, element)) focused = element
      },
      onBlur(event) {
        if (event.currentTarget !== focused) return
        focused = undefined
        scheduleClose()
      },
      onVnodeBeforeUnmount: unmount,
    }
  }

  onScopeDispose(cancelDelay)

  return { ...overlay, close, trigger, enterPanel, leavePanel, isTriggerEvent }
}
