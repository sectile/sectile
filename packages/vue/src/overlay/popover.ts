import { createPopover, type PopoverConnection, type PopoverOptions } from '@sectile/dom/popover'
import {
  createPopupComponents,
  type PopupFactoryOptions,
  type PopupPartProps,
  type PopupPortalProps,
  type PopupRootProps,
  type PopupRootSlotProps,
  type PopupRootExpose,
} from './popup.js'

import { usePopupTriggers, type UsePopupTriggersReturn } from './popup-triggers.js'
export type { PopupTriggerBinding, UsePopupTriggersReturn } from './popup-triggers.js'

/** Share one popover across many triggers; each opens it on click or ArrowDown for its own value. */
export function usePopoverTriggers<Value>(): UsePopupTriggersReturn<Value> {
  return usePopupTriggers<Value>('popover')
}

const parts = createPopupComponents({
  scope: 'popover', role: 'dialog', modal: false, triggerMode: 'click', closeOnInteractOutside: true, positioned: true,
  create: (options: PopupFactoryOptions): PopoverConnection => createPopover(options as PopoverOptions),
})

export const PopoverRoot = parts.Root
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
export type PopoverRootProps = PopupRootProps
export type PopoverRootSlotProps = PopupRootSlotProps
export type PopoverRootExpose = PopupRootExpose
export type PopoverPartProps = PopupPartProps
export type PopoverPortalProps = PopupPortalProps
