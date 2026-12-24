import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { failResult, okResult, unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { PositionRect } from './position.js'
import type { AnchoredPopupLayer, AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
export type { AnchoredPopupDismissalOptions, AnchoredPopupErrorCode, AnchoredPopupLayer, AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
import type { PlacementSwitchable } from './overlay/host/capability.contracts.js'
import { createMenuPopup } from './overlay/menu/menu-popup.js'
import { snapshotPositionRect } from './overlay/position/position.connection.js'
import { createMenuControl, type ContextMenuControl, type ContextMenuOpenOptions, type MenuHostOptions, type MenuConstructionErrorCode } from './overlay/menu/control.js'
export type { ContextMenuOpenOptions, MenuConstructionErrorCode, MenuFocusRequest, MenuItemRegistration } from './overlay/menu/control.js'
export type { LayerCloseReason,PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler } from './overlay/menu/control.js'

/** A context-triggered Menu; the trigger owns keyboard access and focus return. */
export type ContextMenuOptions<ID extends StableID = StableID> = MenuHostOptions<ID> & AnchoredPopupOptions & {
  readonly trigger: HTMLElement
  /** The menu element inside `root`, the popup surface: it takes the menu role, name, items and menu keys. */
  readonly list: HTMLElement
  /** Initial viewport snapshot, also usable when restoring a native connection. */
  readonly anchorRect?: PositionRect
  /** Active or pending invocation restored across a connection replacement. */
  readonly opening?: ContextMenuOpenOptions
}
export type ContextMenuConnection<ID extends StableID = StableID> = ContextMenuControl<ID> & AnchoredPopupLayer & PlacementSwitchable
export type ContextMenuConstructionErrorCode = MenuConstructionErrorCode | 'dom.context-menu-trigger'

export function createContextMenu<ID extends StableID>(options: ContextMenuOptions<ID>): FacadeConnection<ContextMenuConnection<ID>> {
  return unwrap(tryCreateContextMenu(options))
}

export function tryCreateContextMenu<ID extends StableID>(options: ContextMenuOptions<ID>): Result<FacadeConnection<ContextMenuConnection<ID>>, ContextMenuConstructionErrorCode> {
  return createFacadeConnection(options, tryCreateContextMenuConnection)
}

function tryCreateContextMenuConnection<ID extends StableID>(options: ContextMenuOptions<ID>): Result<ContextMenuConnection<ID>, ContextMenuConstructionErrorCode> {
  if (options.root === options.trigger || options.list === options.trigger) return failResult('construction', 'dom.context-menu-trigger', 'ContextMenu trigger must be distinct from its root and list elements.')
  const { list, ...rest } = options
  const popup = createMenuPopup({ ...rest, strategy: rest.strategy ?? 'fixed', side: rest.side ?? 'bottom', sideOffset: rest.sideOffset ?? 0,
    align: rest.align ?? (options.direction === 'rtl' ? 'end' : 'start') })
  const control = createMenuControl({ ...rest, root: list, surface: options.root, anchorRect: snapshotPositionRect(options.anchorRect), kind: 'menu-button', triggerMode: 'context-menu', popup: popup.create })
  return control.ok ? okResult(Object.assign(control.value, popup.layer)) : control
}
