import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import { createMenuPopup, type MenuPopupOptions } from './overlay/menu/menu-popup.js'
import type { MenuConstructionErrorCode } from './overlay/menu/control.js'
export type { MenuConstructionErrorCode, MenuItemRegistration } from './overlay/menu/control.js'
export type { LayerCloseReason,PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler } from './overlay/menu/control.js'
export { getMenuTriggerAttributes, type MenuTriggerAttributesOptions } from './overlay/menu/control.js'
import { createMenuControl, type MenuControl, type MenuHostOptions } from './overlay/menu/control.js'

export type MenuButtonOptions<ID extends StableID = StableID> = MenuHostOptions<ID> & MenuPopupOptions & {
  readonly trigger: HTMLElement
  /** The menu element inside `root`, the popup surface: it takes the menu role, name, items and menu keys. */
  readonly list: HTMLElement
}
export type MenuButtonConnection<ID extends StableID = StableID> = MenuControl<ID>

export function createMenuButton<ID extends StableID>(options: MenuButtonOptions<ID>): FacadeConnection<MenuButtonConnection<ID>> {
  return unwrap(tryCreateMenuButton(options))
}

export function tryCreateMenuButton<ID extends StableID>(options: MenuButtonOptions<ID>): Result<FacadeConnection<MenuButtonConnection<ID>>, MenuConstructionErrorCode> {
  return createFacadeConnection(options, tryCreateMenuButtonConnection)
}

function tryCreateMenuButtonConnection<ID extends StableID>({ list, ...options }: MenuButtonOptions<ID>): Result<MenuButtonConnection<ID>, MenuConstructionErrorCode> {
  return createMenuControl({ ...options, root: list, surface: options.root, kind: 'menu-button', popup: createMenuPopup({ ...options, align: options.align ?? 'start' }) })
}
