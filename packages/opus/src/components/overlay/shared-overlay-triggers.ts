import { usePopoverTriggers, type PopoverRootProps, type PopupOpenChangeRequestDetails, type PopupTriggerBinding } from '@sectile/vue/popover'
import { useTooltipTriggers } from '@sectile/vue/tooltip'
import { computed, watch } from 'vue'
import { usePanelFocus } from './shared-overlay'

export interface SharedOverlayPosition {
  /** Preferred side of the active trigger. */
  side?: PopoverRootProps['side']
  /** Alignment along the active trigger's chosen side. */
  align?: PopoverRootProps['align']
  /** Distance from the active trigger in pixels. */
  sideOffset?: number
}

export type SharedOverlayTriggerBindings = PopupTriggerBinding

export interface SharedOverlaySlots {
  /** Bind trigger(value) to each trigger with a unique value. */
  default(state: { trigger(value: string): SharedOverlayTriggerBindings }): unknown
  /** Content for the active trigger value. */
  content?(state: { value: string; close(): void }): unknown
}

/**
 * The Vue trigger group owns activation, trigger ARIA and the active trigger. Opus adds only the
 * move of focus into a popover opened from the keyboard, timed to its positioner.
 */
export function useSharedOverlayTriggers(
  panel: () => HTMLElement | undefined,
  onOpenChangeRequest: (details: PopupOpenChangeRequestDetails) => void,
  timing?: () => { openDelay: number; closeDelay: number },
) {
  const triggers = timing
    ? useTooltipTriggers<string>({ timing, onOpenChangeRequest })
    : usePopoverTriggers<string>({ onOpenChangeRequest })
  const { focusPanel } = usePanelFocus(triggers.open)
  watch(panel, element => { triggers.content(element) }, { immediate: true, flush: 'post' })
  if (!timing) {
    watch([triggers.open, triggers.active], ([open, active], [wasOpen, previous]) => {
      if (open && triggers.method.value === 'keyboard' && (!wasOpen || active !== previous)) focusPanel(panel)
    }, { flush: 'post' })
  }

  return {
    open: triggers.open,
    active: triggers.active,
    anchor: computed(() => triggers.active.value?.element),
    trigger: triggers.trigger,
    close: triggers.close,
    isTriggerEvent: triggers.contains,
  }
}
