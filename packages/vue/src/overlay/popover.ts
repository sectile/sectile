import { createPopover, type PopoverConnection, type PopoverHover, type PopoverOptions } from '@sectile/dom/popover'
export { createPopoverHover, type PopoverHover, type PopoverHoverOptions } from '@sectile/dom/popover'
import {
  createPopupComponents,
  type PopupFactoryOptions,
  type PopupPartProps,
  type PopupPortalProps,
  type PopupRootComponent,
  type PopupRootProps,
  type PopupRootSlotProps,
  type PositionedPopupRootEmits,
  type PopupRootExpose,
} from './popup.js'

import { usePopupTriggers, type UsePopupTriggersReturn } from './popup-triggers.js'
export type { PopupTriggerBinding, UsePopupTriggersReturn } from './popup-triggers.js'

/**
 * Share one popover across many triggers; each opens it on click or ArrowDown for its own value.
 * A `hover` from `createPopoverHover` also opens it from a resting pointer.
 */
export function usePopoverTriggers<Value>(hover?: () => PopoverHover | undefined): UsePopupTriggersReturn<Value> {
  return usePopupTriggers<Value>('popover', undefined, hover)
}

const parts = createPopupComponents({
  scope: 'popover', role: 'dialog', modal: false, triggerMode: 'click', closeOnInteractOutside: true, positioned: true, hoverIntent: true,
  create: (options: PopupFactoryOptions): PopoverConnection => createPopover(options as PopoverOptions),
})

export const PopoverRoot = parts.Root as unknown as PopupRootComponent<PopoverRootProps, PositionedPopupRootEmits>
export type PopoverOpenChangeHandler = PopupFactoryOptions['onOpenChange']
export type PopoverInteractOutsideHandler = NonNullable<PopupFactoryOptions['onInteractOutside']>
export const PopoverTrigger = parts.Trigger
export const PopoverAnchor = parts.Anchor
export const PopoverPortal = parts.Portal
export const PopoverContent = parts.Content
export const PopoverTitle = parts.Title
export const PopoverDescription = parts.Description
export const PopoverClose = parts.Close
export const PopoverArrow = parts.Arrow
export interface PopoverRootProps extends PopupRootProps {
  /**
   * Also open from a pointer resting on the Trigger, with timing from `createPopoverHover`. Such an
   * opening closes once the pointer has left the Trigger and the content and focus is not inside
   * it, and it neither takes nor returns focus unless focus moved inside. Clicks and keys keep
   * their behavior.
   */
  readonly hover?: PopoverHover
}
export type PopoverRootSlotProps = PopupRootSlotProps
export type PopoverRootExpose = PopupRootExpose
export type PopoverPartProps = PopupPartProps
export type PopoverPortalProps = PopupPortalProps
