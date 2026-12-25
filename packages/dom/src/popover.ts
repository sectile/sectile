import type { LayerHostConnection } from './layer-host.js'
import { applyPopoverEvent, tryCreatePopoverState, type PopoverCommand, type PopoverEvent, type PopoverState } from '@sectile/core/popover'
import { failResult, unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { PositionAlign, PositionSide } from './position.js'
import { createAnchoredPlacement, snapshotPositionRect, type AnchoredOptions } from './overlay/host/anchored-placement.js'
export type { AnchoredOptions, AnchoredPositionOptions, AnchorHiddenPolicy, PopupPositionOptions } from './overlay/host/anchored-placement.js'
import type { PlacementSwitchable } from './overlay/host/capability.contracts.js'
import { createAnchorFocus } from './overlay/host/anchor-focus.js'
import { createDOMPopup, readPopupOpen, type DOMPopupConnection, type PopupTriggerConnection } from './overlay/popup/popup.connection.js'
import type { PopupOpenChangeHandler, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'
import { dialogCapabilities } from './overlay/host/dialog-capabilities.js'
import { createTabExit } from './overlay/host/tab-exit.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'

import { popoverHoverBinder, type PopoverHover } from './overlay/popover-hover.js'
export { createPopoverHover, createPopoverTrigger, type PopoverHover, type PopoverHoverOptions, type PopoverTriggerOptions } from './overlay/popover-hover.js'
export type { PopupTriggerConnection, PopupTriggerOptions } from './overlay/popup/popup.connection.js'
export { createPopupTriggerGroup, type PopupTriggerGroup, type PopupTriggerGroupOptions, type PopupTriggerMethod, type PopupTriggerTarget } from './overlay/popup-triggers.js'
export { isAnchorAvailable, watchAnchorAvailability, type AnchorAvailabilityOptions } from './overlay/anchor-availability.js'
export type { PopupDismissalOptions } from './overlay/popup/popup.connection.js'
export type { PopupBehaviorOptions, PopupBehaviorErrorCode } from './overlay/popup/popup.connection.js'

export type PopoverSide = PositionSide
export type PopoverAlign = PositionAlign
export interface PopoverOptions extends AnchoredOptions {
  readonly root: HTMLElement
  readonly trigger?: HTMLElement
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
  readonly onInitialFocus?: () => void
  readonly onFocusRestore?: () => void
  readonly onUpdate?: () => void
  readonly manageVisibility?: boolean
  readonly retainExit?: boolean
  readonly layerHost?: LayerHostConnection
  /**
   * Also open from a pointer resting on the trigger, with timing from `createPopoverHover`. Such an
   * opening closes once the pointer has left the trigger and the popover and focus is not inside
   * it; it neither takes focus nor returns it unless focus moved inside. Clicks and keys keep
   * their behavior.
   */
  readonly hover?: PopoverHover
  /** The trigger's own connection from `createPopoverTrigger`, for a popover with `hover` whose element is mounted only while it is open. */
  readonly triggerConnection?: PopupTriggerConnection
}

export type PopoverOpenChangeHandler = NonNullable<PopoverOptions['onOpenChange']>
export type PopoverInitialFocusHandler = NonNullable<PopoverOptions['onInitialFocus']>
export type PopoverFocusRestoreHandler = NonNullable<PopoverOptions['onFocusRestore']>
export type PopoverOpenChangeRequestHandler = NonNullable<PopoverOptions['onOpenChangeRequest']>
export type PopoverUpdateHandler = NonNullable<PopoverOptions['onUpdate']>
/** A popover that opens on hover refuses `syncPlacement`: a resting pointer never opens a sheet. */
export interface PopoverConnection extends DOMPopupConnection<PopoverState, PopoverEvent>, PlacementSwitchable {
  updatePosition(): void
  syncPosition(options: import('./overlay/host/anchored-placement.js').PopupPositionOptions): void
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
  let snapshot: (() => boolean) | undefined
  const placement = createAnchoredPlacement({
    root: options.root,
    trigger: options.trigger,
    open: () => snapshot?.() === true,
    whenAnchorHidden: 'hide',
    focus: createAnchorFocus,
  }, options)
  const modal = options.modal ?? false
  const popup = createDOMPopup<PopoverState, PopoverEvent, PopoverCommand>({
    root: options.root,
    trigger: options.trigger,
    role: 'dialog',
    placement,
    capabilities: { ...dialogCapabilities, tabExit: createTabExit },
    anchor: () => placement.anchor ?? options.anchor,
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
    trapFocus: options.trapFocus,
    closeOnEscape: options.closeOnEscape ?? true,
    closeOnInteractOutside: options.closeOnInteractOutside ?? true,
    interactOutsideExclusions: options.interactOutsideExclusions,
    onOpenChangeRequest: options.onOpenChangeRequest,
    manageVisibility: options.manageVisibility,
    retainExit: options.retainExit, layerHost: options.layerHost,
    onOpenChange: options.onOpenChange,
    ...(hover === undefined || options.trigger === undefined ? {} : {
      bindFocusHover: hooks => hover.join(options.triggerConnection, options.trigger!, { root: options.root, hooks }),
    }),
    command: (command) => command.type === 'request-initial-focus' ? options.onInitialFocus?.() : options.onFocusRestore?.(),
    onUpdate: () => { placement.reconcile(); options.onUpdate?.() },
  })
  if (!popup.ok) return popup
  snapshot = () => popup.value.getSnapshot().state.open
  placement.reconcile()
  return { ok: true, value: Object.assign(popup.value, {
    updatePosition: placement.reconcile, syncPosition: placement.sync,
    ...(hover === undefined ? {} : { syncPlacement: () => failResult('transition-rejection', 'dom.placement-unsupported', 'A popover that opens on hover keeps its placement.') }),
  }) }
}
export type { DOMLayerReparentErrorCode, DOMLayerPresentationErrorCode, DOMLayerPresentationSnapshot, DOMLayerPresentationListener, DOMLayerPresentationSubscription } from './overlay/popup/popup.connection.js'
