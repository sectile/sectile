import { createPopover, createPopoverTrigger, type PopoverConnection, type PopoverHover, type PopoverOptions } from '@sectile/dom/popover'
export {
  createPopoverHover, isAnchorAvailable, watchAnchorAvailability,
  type AnchorAvailabilityOptions, type PopoverHover, type PopoverHoverOptions,
} from '@sectile/dom/popover'
export type { AnchorElement } from '@sectile/dom/position'
import { swipeToDismiss } from '@sectile/dom/placement'
import type { Ref } from 'vue'
import { createSheet } from './sheet.js'
import { createHandlePart } from './surface-parts.js'
import {
  createPopupComponents,
  type PopupFactoryOptions,
  type PopupPartProps,
  type PopupPortalProps,
  type PopupRootComponent,
  type SwitchingPopupRootProps,
  type SwitchingPopupRootSlotProps,
  type PositionedPopupRootEmits,
  type PopupRootExpose,
  type PopupOpenChangeRequestHandler,
} from './popup.js'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from './popup.js'

import { usePopupTriggers, type UsePopupTriggersReturn } from './popup-triggers.js'
export type { PopupTriggerBinding, UsePopupTriggersReturn } from './popup-triggers.js'

export interface UsePopoverTriggersOptions {
  /**
   * The open state that somebody else holds, such as the ref of `defineModel`. The triggers ask it to open and close, and
   * show what it then holds. Without it the triggers keep the state themselves.
   */
  readonly open?: Ref<boolean>
  /** Read reactively; a `createPopoverHover` value also opens the popover from a resting pointer. */
  readonly hover?: () => PopoverHover | undefined
  /** Hears each request to open or close before it is applied and may cancel it. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
}

/** Share one popover across many triggers; each opens it on click or ArrowDown for its own value. */
export function usePopoverTriggers<Value>(options: UsePopoverTriggersOptions = {}): UsePopupTriggersReturn<Value> {
  return usePopupTriggers<Value>('popover', options)
}

const parts = createPopupComponents({
  scope: 'popover', role: 'dialog', modal: false, triggerMode: 'click', closeOnInteractOutside: true, positioned: true,
  sheet: createSheet,
  createTrigger: ({ hover }, options) => hover && createPopoverTrigger({ ...options, hover }),
  create: (options: PopupFactoryOptions): PopoverConnection => createPopover(options as PopoverOptions),
})

export const PopoverRoot = parts.Root as unknown as PopupRootComponent<PopoverRootProps, PositionedPopupRootEmits, PopoverRootSlotProps>
export type PopoverOpenChangeHandler = PopupFactoryOptions['onOpenChange']
export type PopoverOpenChangeRequestHandler = PopupOpenChangeRequestHandler
export const PopoverTrigger = parts.Trigger
export const PopoverAnchor = parts.Anchor
export const PopoverPortal = parts.Portal
/** The backdrop of the popover while it is a sheet; otherwise it renders nothing. */
export const PopoverOverlay = parts.Overlay
export const PopoverContent = parts.Content
/** The grip of the popover while it is a sheet. While it is mounted, swiping that sheet down closes it. */
export const PopoverHandle = /* @__PURE__ */ createHandlePart('SectilePopoverHandle', (part) => parts.useRoot(part), swipeToDismiss)
export const PopoverTitle = parts.Title
export const PopoverDescription = parts.Description
export const PopoverClose = parts.Close
export const PopoverArrow = parts.Arrow
export interface PopoverRootProps extends SwitchingPopupRootProps {
  /**
   * Also open from a pointer resting on the Trigger, with timing from `createPopoverHover`. Such an
   * opening closes once the pointer has left the Trigger and the content and focus is not inside
   * it, and it neither takes nor returns focus unless focus moved inside. Clicks and keys keep
   * their behavior. `sheet` has no effect on a popover with it.
   */
  readonly hover?: PopoverHover
  /** Elements whose pointer and focus input does not count as outside the popover. */
  readonly interactOutsideExclusions?: readonly HTMLElement[]
}
export type PopoverRootSlotProps = SwitchingPopupRootSlotProps
export type PopoverRootExpose = PopupRootExpose
export type PopoverPartProps = PopupPartProps
export type PopoverPortalProps = PopupPortalProps
