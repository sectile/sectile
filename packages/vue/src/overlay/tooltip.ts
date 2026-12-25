import { createTooltip, createTooltipTrigger, getTooltipTriggerAttributes, type TooltipConnection, type TooltipOptions } from '@sectile/dom/tooltip'
import type { DefineSetupFnComponent, EmitsToProps, PublicProps, SlotsType, VNodeChild } from 'vue'
export { createTooltipGroup, type TooltipGroup } from '@sectile/dom/tooltip'
import type { TooltipTimingOptions } from '@sectile/dom/tooltip'
import {
  createPopupComponents,
  type PositionedPopupRootEmits,
  type PopupFactoryOptions,
  type PopupPartProps,
  type PopupPortalProps,
  type PopupRootProps,
  type PopupRootSlotProps,
  type PopupRootExpose,
  type PopupOpenChangeRequestHandler,
} from './popup.js'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from './popup.js'

import { usePopupTriggers, type PopupTriggerTiming, type UsePopupTriggersReturn } from './popup-triggers.js'
export type { PopupTriggerBinding, PopupTriggerTiming, UsePopupTriggersReturn } from './popup-triggers.js'

export interface UseTooltipTriggersOptions {
  /** Read reactively. */
  readonly timing?: () => PopupTriggerTiming
  /** Hears each request to open or close before it is applied and may cancel it. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
}

/** Share one tooltip across many triggers; each opens it on hover or visible focus for its own value. */
export function useTooltipTriggers<Value>(options: UseTooltipTriggersOptions = {}): UsePopupTriggersReturn<Value> {
  return usePopupTriggers<Value>('tooltip', options)
}

const parts = createPopupComponents({
  scope: 'tooltip', role: 'tooltip', modal: false, triggerMode: 'focus-hover', positioned: true,
  describeTrigger: (describedBy, id, active) => getTooltipTriggerAttributes({ describedBy, id, active })['aria-describedby'],
  createTrigger: ({ openDelay, closeDelay, group }, options) => createTooltipTrigger({ ...options, openDelay, closeDelay, group }),
  create: (options: PopupFactoryOptions): TooltipConnection => {
    const {
      modal: _modal,
      label: _label,
      labelledBy: _labelledBy,
      describedBy: _describedBy,
      autoFocus: _autoFocus,
      restoreFocus: _restoreFocus,
      trapFocus: _trapFocus,
      closeOnInteractOutside: _closeOnInteractOutside,
      closeOnFocusLeave: _closeOnFocusLeave,
      ...tooltipOptions
    } = options
    return createTooltip({ ...tooltipOptions, id: options.root.id } as TooltipOptions)
  },
})

export type TooltipRootEmits = PositionedPopupRootEmits
type TooltipEmits = TooltipRootEmits
type Props = TooltipRootProps & PublicProps & EmitsToProps<TooltipEmits>
type Instance = InstanceType<DefineSetupFnComponent<TooltipRootProps, TooltipEmits, SlotsType<{ default: (state: TooltipRootSlotProps) => VNodeChild }>>>
export const TooltipRoot: new (props: Props) => Omit<Instance, '$props'> & { readonly $props: Props } & TooltipRootExpose = parts.Root as unknown as new (props: Props) => Omit<Instance, '$props'> & { readonly $props: Props } & TooltipRootExpose
export type TooltipOpenChangeHandler = PopupFactoryOptions['onOpenChange']
export type TooltipOpenChangeRequestHandler = PopupOpenChangeRequestHandler
export const TooltipTrigger = parts.Trigger
export const TooltipPortal = parts.Portal
export const TooltipContent = parts.Content
export const TooltipArrow = parts.Arrow
export interface TooltipRootProps extends TooltipTimingOptions {
  readonly anchor?: PopupRootProps['anchor']
  readonly open?: PopupRootProps['open']; readonly defaultOpen?: PopupRootProps['defaultOpen']
  readonly disabled?: PopupRootProps['disabled']; readonly closeOnEscape?: PopupRootProps['closeOnEscape']
  readonly position?: PopupRootProps['position']; readonly side?: PopupRootProps['side']
  readonly align?: PopupRootProps['align']; readonly sideOffset?: PopupRootProps['sideOffset']
  readonly collisionPadding?: PopupRootProps['collisionPadding']; readonly collisionBoundary?: PopupRootProps['collisionBoundary']
  readonly avoidCollisions?: PopupRootProps['avoidCollisions']; readonly arrowPadding?: PopupRootProps['arrowPadding']
  readonly flip?: PopupRootProps['flip']; readonly shift?: PopupRootProps['shift']
  readonly whenAnchorHidden?: PopupRootProps['whenAnchorHidden']; readonly strategy?: PopupRootProps['strategy']
  readonly tracking?: PopupRootProps['tracking']; readonly unmountOnExit?: PopupRootProps['unmountOnExit']
}
export type TooltipRootSlotProps = PopupRootSlotProps
export type TooltipRootExpose = PopupRootExpose
export type TooltipPartProps = PopupPartProps
export type TooltipPortalProps = PopupPortalProps
