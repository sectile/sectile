import type { LayerHostConnection } from './layer-host.js'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import { applyTooltipEvent, tryCreateTooltipState, type TooltipCommand, type TooltipEvent, type TooltipState } from '@sectile/core/tooltip'
import type { PopupAnchorPositionedHandler, PositionAlign, PositionOptions, PositionRect, PositionSide } from './position.js'
import { PositionedPopup, snapshotPositionRect } from './overlay/positioned-popup.js'
export type { PopupPositionOptions } from './overlay/positioned-popup.js'
import { createDOMPopup, readPopupOpen, type DOMPopupConnection, type PopupBehaviorOptions, type PopupBehaviorErrorCode, type PopupDismissalOptions as BaseDismissalOptions } from './overlay/popup/popup.connection.js'
import { connectTooltipInteraction } from './overlay/tooltip-interaction.js'
import { anchoredPlacement } from './overlay/host/placement-strategy.js'
import type { TooltipTimingOptions } from './overlay/tooltip-interaction.js'
export { createTooltipGroup, type TooltipGroup, type TooltipTimingOptions } from './overlay/tooltip-interaction.js'
export { createPopupTriggerGroup, type PopupTriggerGroup, type PopupTriggerGroupOptions, type PopupTriggerMethod, type PopupTriggerTarget } from './overlay/popup-triggers.js'
export { getTooltipTriggerAttributes, connectTooltipDescription, type TooltipTriggerAttributes, type TooltipTriggerAttributesOptions } from './overlay/tooltip-interaction.js'

export type TooltipSide = PositionSide
/** A tooltip takes no press or focus, so only Escape is optional. */
export type PopupDismissalOptions = Pick<BaseDismissalOptions, 'closeOnEscape'>
export type { PopupBehaviorOptions, PopupBehaviorErrorCode } from './overlay/popup/popup.connection.js'
export type TooltipAlign = PositionAlign
export interface TooltipOptions extends PositionOptions, TooltipTimingOptions {
  readonly root: HTMLElement
  readonly trigger?: HTMLElement
  readonly anchor?: HTMLElement
  /** Viewport snapshot; trigger/anchor remains the document and lifecycle context. */
  readonly anchorRect?: PositionRect
  readonly arrow?: HTMLElement
  readonly id?: string
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly closeOnEscape?: boolean
  readonly onOpenChangeRequest?: import('./overlay/popup/popup.connection.js').PopupOpenChangeRequestHandler
  readonly onOpenChange?: import('./overlay/popup/popup.connection.js').PopupOpenChangeHandler
  readonly onAnchorPositioned?: PopupAnchorPositionedHandler
  readonly onUpdate?: () => void
  readonly manageVisibility?: boolean
  readonly retainExit?: boolean
  readonly layerHost?: LayerHostConnection
  readonly position?: boolean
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
  syncPosition(options: import('./overlay/positioned-popup.js').PopupPositionOptions): void
}
export function createTooltip(o: TooltipOptions): FacadeConnection<TooltipConnection> {
  return unwrap(tryCreateTooltip(o))
}

export function tryCreateTooltip(o: TooltipOptions): Result<FacadeConnection<TooltipConnection>> {
  return createFacadeConnection(o, tryCreateTooltipConnection)
}

function tryCreateTooltipConnection(o: TooltipOptions): Result<TooltipConnection> {
  if (o.anchorRect !== undefined) o = { ...o, anchorRect: snapshotPositionRect(o.anchorRect)! }
  let connection: PositionedPopup<TooltipState, TooltipEvent> | undefined
  const popup = createDOMPopup<TooltipState, TooltipEvent, TooltipCommand>({
    root: o.root,
    trigger: o.trigger,
    role: 'tooltip',
    placement: anchoredPlacement,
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
    bindFocusHover: hooks => connectTooltipInteraction({ root: o.root, trigger: o.trigger, id: o.id,
      ...(o.openDelay === undefined ? {} : { openDelay: o.openDelay }), ...(o.closeDelay === undefined ? {} : { closeDelay: o.closeDelay }),
      ...(o.group === undefined ? {} : { group: o.group }) }, hooks),
    onOpenChange: o.onOpenChange,
    onPresentationSuspend: () => { connection?.suspendResources() },
    onPresentationResume: () => { connection?.resumeResources() },
    onUpdate: () => { connection?.updatePosition(); o.onUpdate?.() },
  })
  if (!popup.ok) return popup
  connection = new PositionedPopup<TooltipState, TooltipEvent>(popup.value, o)
  connection.updatePosition()
  return { ok: true, value: connection }
}
export type { DOMLayerReparentErrorCode, DOMLayerPresentationErrorCode, DOMLayerPresentationSnapshot, DOMLayerPresentationListener, DOMLayerPresentationSubscription } from './overlay/popup/popup.connection.js'
