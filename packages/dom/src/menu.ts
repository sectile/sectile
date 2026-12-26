import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createMenuControl,
  type InlineMenuControlOptions,
  type MenuConstructionErrorCode,
  type MenuControl,
  type MenuControlConfiguration,
} from './overlay/menu/control.js'

export type { MenuPolicies } from '@sectile/core/menu'
export type { TreeNodeInput as MenuItemDefinition } from '@sectile/core/tree'
export type { TypeaheadOptions } from '@sectile/core/typeahead'
export {
  getMenuFallbackItem,
  getMenuItemAttributes,
  getMenuRootAttributes,
  getMenuSubmenuPlacement,
  type MenuCheckedValue,
  type MenuFallbackItemOptions,
  type MenuItemAttributesOptions,
  type MenuKind,
  type MenuRootAttributesOptions,
  type MenuSubmenuPlacement,
} from './overlay/menu/menu.attributes.js'
export type { MenuConstructionErrorCode, MenuFocusRequest, MenuItemRegistration } from './overlay/menu/control.js'
export { readMenuOpenIntent, type MenuOpenIntent } from './overlay/menu/open-intent.js'

/** What `configure` takes: the items of a menu and the rules for them. */
export type MenuConfiguration<ID extends StableID = StableID> = MenuControlConfiguration<ID>
/** A menu that is a part of the page, so it is always open. */
export type MenuOptions<ID extends StableID = StableID> = InlineMenuControlOptions<ID>
export type MenuConnection<ID extends StableID = StableID> = MenuControl<ID>

export function createMenu<ID extends StableID>(options: MenuOptions<ID>): FacadeConnection<MenuConnection<ID>> {
  return unwrap(tryCreateMenu(options))
}

export function tryCreateMenu<ID extends StableID>(
  options: MenuOptions<ID>,
): Result<FacadeConnection<MenuConnection<ID>>, MenuConstructionErrorCode> {
  return createFacadeConnection(options, (resolved) => createMenuControl({ ...resolved, kind: 'menu' }))
}
