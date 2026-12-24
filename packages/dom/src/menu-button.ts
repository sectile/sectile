import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { okResult, unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { AnchoredPopupLayer, AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
export type { AnchoredPopupDismissalOptions, AnchoredPopupErrorCode, AnchoredPopupLayer, AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
import type { PlacementSwitchable } from './overlay/host/capability.contracts.js'
import { createMenuPopup } from './overlay/menu/menu-popup.js'
import type { MenuConstructionErrorCode } from './overlay/menu/control.js'
export type { MenuConstructionErrorCode, MenuFocusRequest, MenuItemRegistration } from './overlay/menu/control.js'
export type { LayerCloseReason,PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler } from './overlay/menu/control.js'
export { getMenuTriggerAttributes, type MenuTriggerAttributesOptions } from './overlay/menu/control.js'
import { createMenuControl, type MenuControl, type MenuHostOptions } from './overlay/menu/control.js'

export type MenuButtonOptions<ID extends StableID = StableID> = MenuHostOptions<ID> & AnchoredPopupOptions & {
  readonly trigger: HTMLElement
  /** The menu element inside `root`, the popup surface: it takes the menu role, name, items and menu keys. */
  readonly list: HTMLElement
}
export type MenuButtonConnection<ID extends StableID = StableID> = MenuControl<ID> & AnchoredPopupLayer & PlacementSwitchable

export function createMenuButton<ID extends StableID>(options: MenuButtonOptions<ID>): FacadeConnection<MenuButtonConnection<ID>> {
  return unwrap(tryCreateMenuButton(options))
}

export function tryCreateMenuButton<ID extends StableID>(options: MenuButtonOptions<ID>): Result<FacadeConnection<MenuButtonConnection<ID>>, MenuConstructionErrorCode> {
  return createFacadeConnection(options, tryCreateMenuButtonConnection)
}

function tryCreateMenuButtonConnection<ID extends StableID>({ list, ...options }: MenuButtonOptions<ID>): Result<MenuButtonConnection<ID>, MenuConstructionErrorCode> {
  const popup = createMenuPopup({ ...options, align: options.align ?? 'start' })
  const control = createMenuControl({ ...options, root: list, surface: options.root, kind: 'menu-button', popup: popup.create })
  return control.ok ? okResult(Object.assign(control.value, popup.layer)) : control
}
