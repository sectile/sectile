import type { LayerHostConnection } from './layer-host.js'
import { applyPopoverEvent, tryCreatePopoverState, type PopoverCommand, type PopoverEvent, type PopoverState } from '@sectile/core/popover'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { PopupAnchorPositionedHandler, PositionAlign, PositionOptions, PositionRect, PositionSide } from './position.js'
import { PositionedPopup, snapshotPositionRect } from './overlay/positioned-popup.js'
export type { PopupPositionOptions } from './overlay/positioned-popup.js'
import { createDOMPopup, readPopupOpen, type DOMPopupConnection } from './overlay/popup/popup.connection.js'
import type { PopupOpenChangeHandler, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'
import { dialogCapabilities } from './overlay/host/dialog-capabilities.js'
import { createTabExit } from './overlay/host/tab-exit.js'
import { anchoredPlacement } from './overlay/host/placement-strategy.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'

import { popoverHoverBinder, type PopoverHover } from './overlay/popover-hover.js'
export { createPopoverHover, type PopoverHover, type PopoverHoverOptions } from './overlay/popover-hover.js'
export { createPopupTriggerGroup, type PopupTriggerGroup, type PopupTriggerGroupOptions, type PopupTriggerMethod, type PopupTriggerTarget } from './overlay/popup-triggers.js'
export type { PopupDismissalOptions } from './overlay/popup/popup.connection.js'
export type { PopupBehaviorOptions, PopupBehaviorErrorCode } from './overlay/popup/popup.connection.js'

export type PopoverSide = PositionSide
export type PopoverAlign = PositionAlign
export interface PopoverOptions extends PositionOptions {
  readonly root: HTMLElement
  readonly trigger?: HTMLElement
  readonly anchor?: HTMLElement
  /** Viewport snapshot; trigger/anchor remains the document and lifecycle context. */
  readonly anchorRect?: PositionRect
  readonly arrow?: HTMLElement
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly modal?: boolean
  readonly label?: string
  readonly labelledBy?: string
  readonly describedBy?: string
  readonly initialFocus?: HTMLElement
  readonly autoFocus?: boolean
  readonly restoreFocus?: boolean
  /** Borrowed initiating target; independent of positioning anchor or trigger ownership. */
  readonly restoreFocusTarget?: HTMLElement
  readonly trapFocus?: boolean
  readonly closeOnEscape?: boolean
  readonly closeOnInteractOutside?: boolean
  readonly closeOnFocusLeave?: boolean
  readonly interactOutsideExclusions?: readonly HTMLElement[]
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onOpenChange?: PopupOpenChangeHandler
  readonly onAnchorPositioned?: PopupAnchorPositionedHandler
  readonly onInitialFocus?: () => void
  readonly onFocusRestore?: () => void
  readonly onUpdate?: () => void
  readonly manageVisibility?: boolean
  readonly retainExit?: boolean
  readonly layerHost?: LayerHostConnection
  readonly position?: boolean
  /**
   * Also open from a pointer resting on the trigger, with timing from `createPopoverHover`. Such an
   * opening closes once the pointer has left the trigger and the popover and focus is not inside
   * it; it neither takes focus nor returns it unless focus moved inside. Clicks and keys keep
   * their behavior.
   */
  readonly hover?: PopoverHover
}

export type PopoverOpenChangeHandler = NonNullable<PopoverOptions['onOpenChange']>
export type PopoverInitialFocusHandler = NonNullable<PopoverOptions['onInitialFocus']>
export type PopoverFocusRestoreHandler = NonNullable<PopoverOptions['onFocusRestore']>
export type PopoverOpenChangeRequestHandler = NonNullable<PopoverOptions['onOpenChangeRequest']>
export type PopoverUpdateHandler = NonNullable<PopoverOptions['onUpdate']>
export interface PopoverConnection extends DOMPopupConnection<PopoverState, PopoverEvent> {
  updatePosition(): void
  syncPosition(options: import('./overlay/positioned-popup.js').PopupPositionOptions): void
}

export function createPopover(options: PopoverOptions): FacadeConnection<PopoverConnection> {
  return unwrap(tryCreatePopover(options))
}

export function tryCreatePopover(options: PopoverOptions): Result<FacadeConnection<PopoverConnection>> {
  return createFacadeConnection(options, tryCreatePopoverConnection)
}

function tryCreatePopoverConnection(options: PopoverOptions): Result<PopoverConnection> {
  const hover = options.hover === undefined ? undefined : popoverHoverBinder(options.hover)
  if (options.anchorRect !== undefined) options = { ...options, anchorRect: snapshotPositionRect(options.anchorRect)! }
  let connection: PositionedPopup<PopoverState, PopoverEvent> | undefined
  const modal = options.modal ?? false
  const popup = createDOMPopup<PopoverState, PopoverEvent, PopoverCommand>({
    root: options.root,
    trigger: options.trigger,
    role: 'dialog',
    placement: anchoredPlacement,
    capabilities: { ...dialogCapabilities, tabExit: createTabExit },
    anchor: () => connection?.anchor ?? options.anchor,
    closeOnFocusLeave: options.closeOnFocusLeave ?? false,
    modal,
    label: options.label,
    labelledBy: options.labelledBy,
    describedBy: options.describedBy,
    controlled: options.open !== undefined,
    initial: tryCreatePopoverState(options.open ?? options.defaultOpen ?? false),
    open: 'open', toggle: 'toggle', close: 'close',
    reducer: applyPopoverEvent,
    create: tryCreatePopoverState,
    read: readPopupOpen,
    interaction: options,
    initialFocus: options.initialFocus,
    autoFocus: options.autoFocus ?? false,
    restoreFocus: options.restoreFocus ?? true,
    ...(options.restoreFocusTarget === undefined ? {} : { restoreFocusTarget: options.restoreFocusTarget }),
    trapFocus: options.trapFocus ?? modal,
    closeOnEscape: options.closeOnEscape ?? true,
    closeOnInteractOutside: options.closeOnInteractOutside ?? true,
    interactOutsideExclusions: options.interactOutsideExclusions,
    onOpenChangeRequest: options.onOpenChangeRequest,
    manageVisibility: options.manageVisibility,
    retainExit: options.retainExit, layerHost: options.layerHost,
    onOpenChange: options.onOpenChange,
    ...(hover === undefined || options.trigger === undefined ? {} : {
      bindFocusHover: hooks => hover(options.root, options.trigger!, hooks),
    }),
    onPresentationSuspend: () => { connection?.suspendResources() },
    onPresentationResume: () => { connection?.resumeResources() },
    command: (command) => command.type === 'request-initial-focus' ? options.onInitialFocus?.() : options.onFocusRestore?.(),
    onUpdate: () => { connection?.updatePosition(); options.onUpdate?.() },
  })
  if (!popup.ok) return popup
  connection = new PositionedPopup<PopoverState, PopoverEvent>(popup.value, options)
  connection.updatePosition()
  return { ok: true, value: connection }
}
export type { DOMLayerReparentErrorCode, DOMLayerPresentationErrorCode, DOMLayerPresentationSnapshot, DOMLayerPresentationListener, DOMLayerPresentationSubscription } from './overlay/popup/popup.connection.js'
