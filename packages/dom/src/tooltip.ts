import type { LayerHostConnection } from './layer-host.js'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import { applyTooltipEvent, tryCreateTooltipState, type TooltipCommand, type TooltipEvent, type TooltipState } from '@sectile/core/tooltip'
import type { PositionAlign, PositionSide } from './position.js'
import { createAnchoredPlacement, snapshotPositionRect, type AnchoredOptions } from './overlay/host/anchored-placement.js'
export type { AnchoredOptions, AnchoredPositionOptions, AnchorHiddenPolicy, PopupPositionOptions } from './overlay/host/anchored-placement.js'
import { createDOMPopup, readPopupOpen, type DOMPopupConnection, type PopupBehaviorOptions, type PopupBehaviorErrorCode, type PopupDismissalOptions as BaseDismissalOptions, type PopupTriggerConnection } from './overlay/popup/popup.connection.js'
import { joinTriggerInput } from './overlay/hover-intent.js'
import { createTooltipInput } from './overlay/tooltip-interaction.js'
import type { TooltipTimingOptions } from './overlay/tooltip-interaction.js'
export { createTooltipGroup, createTooltipTrigger, type TooltipGroup, type TooltipTimingOptions, type TooltipTriggerOptions } from './overlay/tooltip-interaction.js'
export type { PopupTriggerConnection, PopupTriggerOptions } from './overlay/popup/popup.connection.js'
export { createPopupTriggerGroup, type PopupTriggerGroup, type PopupTriggerGroupOptions, type PopupTriggerMethod, type PopupTriggerTarget } from './overlay/popup-triggers.js'
export { getTooltipTriggerAttributes, connectTooltipDescription, type TooltipTriggerAttributes, type TooltipTriggerAttributesOptions } from './overlay/tooltip-interaction.js'

export type TooltipSide = PositionSide
/** A tooltip takes no press or focus, so only Escape is optional. */
export type PopupDismissalOptions = Pick<BaseDismissalOptions, 'closeOnEscape'>
export type { PopupBehaviorOptions, PopupBehaviorErrorCode } from './overlay/popup/popup.connection.js'
export type TooltipAlign = PositionAlign
export interface TooltipOptions extends AnchoredOptions, TooltipTimingOptions {
  readonly root: HTMLElement
  readonly trigger?: HTMLElement
  /**
   * The trigger's own connection from `createTooltipTrigger`, for a tooltip whose element is mounted only while it is
   * open. Its delays and group apply instead of the ones here.
   */
  readonly triggerConnection?: PopupTriggerConnection
  readonly id?: string
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly closeOnEscape?: boolean
  readonly onOpenChangeRequest?: import('./overlay/popup/popup.connection.js').PopupOpenChangeRequestHandler
  readonly onOpenChange?: import('./overlay/popup/popup.connection.js').PopupOpenChangeHandler
  readonly onUpdate?: () => void
  readonly manageVisibility?: boolean
  readonly retainExit?: boolean
  readonly layerHost?: LayerHostConnection
}

export type TooltipOpenChangeHandler = NonNullable<TooltipOptions['onOpenChange']>
export type TooltipOpenChangeRequestHandler = NonNullable<TooltipOptions['onOpenChangeRequest']>
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'
export type TooltipUpdateHandler = NonNullable<TooltipOptions['onUpdate']>
export type TooltipBehaviorOptions = PopupBehaviorOptions & {
  readonly modal: false
  readonly autoFocus: false
  readonly restoreFocus: false
  readonly trapFocus: false
}
export interface TooltipConnection extends Omit<DOMPopupConnection<TooltipState, TooltipEvent>, 'syncDismissal'> {
  syncDismissal(options: PopupDismissalOptions): Result<void>
  syncBehavior(options: TooltipBehaviorOptions): Result<void, PopupBehaviorErrorCode>
  updatePosition(): void
  syncPosition(options: import('./overlay/host/anchored-placement.js').PopupPositionOptions): void
}
export function createTooltip(o: TooltipOptions): FacadeConnection<TooltipConnection> {
  return unwrap(tryCreateTooltip(o))
}

export function tryCreateTooltip(o: TooltipOptions): Result<FacadeConnection<TooltipConnection>> {
  return createFacadeConnection(o, tryCreateTooltipConnection)
}

function tryCreateTooltipConnection(o: TooltipOptions): Result<TooltipConnection> {
  if (o.anchorRect !== undefined) o = { ...o, anchorRect: snapshotPositionRect(o.anchorRect)! }
  let snapshot: (() => boolean) | undefined
  const placement = createAnchoredPlacement({ root: o.root, trigger: o.trigger, open: () => snapshot?.() === true, whenAnchorHidden: 'close' }, o)
  const popup = createDOMPopup<TooltipState, TooltipEvent, TooltipCommand>({
    root: o.root,
    trigger: o.trigger,
    role: 'tooltip',
    placement,
    controlled: o.open !== undefined,
    initial: tryCreateTooltipState(o.open ?? o.defaultOpen ?? false),
    open: 'open', toggle: 'toggle', close: 'close',
    reducer: applyTooltipEvent,
    create: tryCreateTooltipState,
    read: readPopupOpen,
    interaction: o,
    closeOnEscape: o.closeOnEscape ?? true,
    onOpenChangeRequest: o.onOpenChangeRequest,
    triggerMode: 'focus-hover',
    manageVisibility: o.manageVisibility,
    retainExit: o.retainExit, layerHost: o.layerHost,
    bindFocusHover: hooks => joinTriggerInput(o.triggerConnection, () => createTooltipInput(o, hooks), { root: o.root, id: o.id, hooks }),
    onOpenChange: o.onOpenChange,
    onUpdate: () => { placement.reconcile(); o.onUpdate?.() },
  })
  if (!popup.ok) return popup
  snapshot = () => popup.value.getSnapshot().state.open
  placement.reconcile()
  return { ok: true, value: Object.assign(popup.value, { updatePosition: placement.reconcile, syncPosition: placement.sync }) }
}
export type { DOMLayerReparentErrorCode, DOMLayerPresentationErrorCode, DOMLayerPresentationSnapshot, DOMLayerPresentationListener, DOMLayerPresentationSubscription } from './overlay/popup/popup.connection.js'
