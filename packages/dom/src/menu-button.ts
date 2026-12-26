import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { okResult, unwrap } from '@sectile/core/result'
import type { AnchoredPopupLayer, AnchoredPopupOptions } from './overlay/host/anchored-popup.js'
import type { PlacementSwitchable } from './overlay/host/capability.contracts.js'
import {
  createMenuControl,
  type MenuConstructionErrorCode,
  type MenuControlConfiguration,
  type PopupMenuControl,
  type PopupMenuControlOptions,
} from './overlay/menu/control.js'
import { createMenuPopup } from './overlay/menu/menu-popup.js'

export type {
  AnchoredPopupDismissalOptions, AnchoredPopupErrorCode, AnchoredPopupLayer, AnchoredPopupOptions,
} from './overlay/host/anchored-popup.js'
export { getMenuTriggerAttributes, type MenuTriggerAttributesOptions } from './overlay/menu/menu.attributes.js'
export type {
  LayerCloseReason, MenuConstructionErrorCode, MenuFocusRequest, MenuItemRegistration, PopupInputMethod, PopupOpenChangeDetails,
  PopupOpenChangeHandler,
} from './overlay/menu/control.js'

/** What `configure` takes: the items of the menu and the rules for them. */
export type MenuButtonConfiguration<ID extends StableID = StableID> = MenuControlConfiguration<ID>
export type MenuButtonOptions<ID extends StableID = StableID> = PopupMenuControlOptions<ID> & AnchoredPopupOptions & {
  /** The menu element inside `root`, the popup surface: it takes the menu role, name, items and menu keys. */
  readonly list: HTMLElement
}
export type MenuButtonConnection<ID extends StableID = StableID> = PopupMenuControl<ID> & AnchoredPopupLayer & PlacementSwitchable

export function createMenuButton<ID extends StableID>(options: MenuButtonOptions<ID>): FacadeConnection<MenuButtonConnection<ID>> {
  return unwrap(tryCreateMenuButton(options))
}

export function tryCreateMenuButton<ID extends StableID>(
  options: MenuButtonOptions<ID>,
): Result<FacadeConnection<MenuButtonConnection<ID>>, MenuConstructionErrorCode> {
  return createFacadeConnection(options, tryCreateMenuButtonConnection)
}

function tryCreateMenuButtonConnection<ID extends StableID>(
  { list, ...options }: MenuButtonOptions<ID>,
): Result<MenuButtonConnection<ID>, MenuConstructionErrorCode> {
  const popup = createMenuPopup({ ...options, align: options.align ?? 'start' })
  const control = createMenuControl({ ...options, root: list, surface: options.root, kind: 'menu-button', popup: popup.create })
  return control.ok ? okResult(Object.assign(control.value, popup.layer)) : control
}
