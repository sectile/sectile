/**
 * The popup of a time picker: columns of choices next to a time field that keeps its own text and value. It follows the
 * rules of the date pickers, and an opening moves focus into the first column.
 */
import { applyPopoverEvent, tryCreatePopoverState, type PopoverCommand, type PopoverEvent, type PopoverState } from '@sectile/core/popover'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap, type Result } from '@sectile/core/result'
import { aligned, type ChoicePopupOptions } from '../choice/choice-popup.js'
import { createAnchorFocus } from '../overlay/host/anchor-focus.js'
import { createAnchoredPlacement, type PopupPositionOptions } from '../overlay/host/anchored-placement.js'
import type { CreateOverlayOpeningFocus, OverlayCapabilityFactories } from '../overlay/host/capability.contracts.js'
import { createFocusLeave } from '../overlay/host/focus-leave.js'
import { createFocusReturn } from '../overlay/host/focus-return.js'
import type { PlacementSwitchable } from '../overlay/host/capability.contracts.js'
import { createOpeningFocus } from '../overlay/host/opening-focus.js'
import { createTabExit } from '../overlay/host/tab-exit.js'
import { createDOMPopup, readPopupOpen, type DOMPopupConnection, type PopupOpenChangeHandler, type PopupOpenChangeRequestHandler } from '../overlay/popup/popup.connection.js'
import { surfaceMoveFocus } from '../overlay/surface-move.js'

export type { AnchorHiddenPolicy, PopupPositionOptions } from '../overlay/host/anchored-placement.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../overlay/popup/popup.connection.js'

export interface TimePickerPopupOptions extends ChoicePopupOptions {
  readonly root: HTMLElement
  readonly trigger?: HTMLElement
  /** The element the popup is placed against, such as the whole field. Default is the trigger. */
  readonly anchor?: HTMLElement
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly disabled?: boolean
  readonly label?: string
  readonly labelledBy?: string
  readonly describedBy?: string
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onOpenChange?: PopupOpenChangeHandler
  readonly onUpdate?: () => void
}

export interface TimePickerPopupConnection extends DOMPopupConnection<PopoverState, PopoverEvent>, PlacementSwitchable {
  /** Replaces the placement options; omitted ones return to their defaults. */
  syncPosition(options: PopupPositionOptions): void
}

/** A listbox keeps the focus itself and names its current choice, so focusing the first column focuses that choice. */
function firstColumn(popup: HTMLElement): HTMLElement | undefined {
  return popup.querySelector<HTMLElement>('[role="listbox"]:not([aria-disabled="true"])') ?? undefined
}
const createColumnFocus: CreateOverlayOpeningFocus = (context) => createOpeningFocus({
  ...context,
  behavior: () => {
    const column = firstColumn(context.surface)
    return { ...context.behavior(), ...(column === undefined ? {} : { initialFocus: column }) }
  },
})

export function createTimePickerPopup(options: TimePickerPopupOptions): FacadeConnection<TimePickerPopupConnection> {
  return unwrap(tryCreateTimePickerPopup(options))
}

export function tryCreateTimePickerPopup(options: TimePickerPopupOptions): Result<FacadeConnection<TimePickerPopupConnection>> {
  return createFacadeConnection(options, construct)
}

function construct(options: TimePickerPopupOptions): Result<TimePickerPopupConnection> {
  const { root, trigger } = options
  let snapshot: (() => boolean) | undefined
  const placement = createAnchoredPlacement({
    root, trigger, open: () => snapshot?.() === true, whenAnchorHidden: 'hide', focus: createAnchorFocus,
  }, aligned(options))
  const capabilities: OverlayCapabilityFactories = {
    openingFocus: createColumnFocus, focusReturn: createFocusReturn, moveFocus: surfaceMoveFocus,
    focusLeave: createFocusLeave, tabExit: createTabExit,
  }
  const popup = createDOMPopup<PopoverState, PopoverEvent, PopoverCommand>({
    root, trigger, role: 'dialog', placement, capabilities, modal: false,
    label: options.label, labelledBy: options.labelledBy, describedBy: options.describedBy,
    controlled: options.open !== undefined,
    initial: tryCreatePopoverState(options.open ?? options.defaultOpen ?? false),
    open: 'open', toggle: 'toggle', close: 'close',
    reducer: applyPopoverEvent, create: tryCreatePopoverState, read: readPopupOpen,
    interaction: options,
    autoFocus: true, restoreFocus: true, focusTarget: () => firstColumn(root),
    closeOnEscape: options.closeOnEscape ?? true,
    closeOnInteractOutside: options.closeOnInteractOutside ?? true,
    closeOnFocusLeave: options.closeOnFocusLeave ?? true,
    manageVisibility: options.manageVisibility, retainExit: options.retainExit, layerHost: options.layerHost,
    onOpenChangeRequest: options.onOpenChangeRequest,
    onOpenChange: options.onOpenChange,
    onUpdate: () => { placement.reconcile(); options.onUpdate?.() },
  })
  if (!popup.ok) return popup
  snapshot = () => popup.value.getSnapshot().state.open
  placement.reconcile()
  return { ok: true, value: Object.assign(popup.value, { syncPosition: (next: PopupPositionOptions) => { placement.sync(aligned(next)) } }) }
}
