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

export type { MenuConstructionErrorCode, MenuFocusRequest, MenuItemRegistration } from './overlay/menu/control.js'

/** What `configure` takes: the items of a navigation menu and the rules for them. */
export type NavigationMenuConfiguration<ID extends StableID = StableID> = MenuControlConfiguration<ID>
export type NavigationMenuOptions<ID extends StableID = StableID> = InlineMenuControlOptions<ID>
export type NavigationMenuConnection<ID extends StableID = StableID> = MenuControl<ID>

export function createNavigationMenu<ID extends StableID>(
  options: NavigationMenuOptions<ID>,
): FacadeConnection<NavigationMenuConnection<ID>> {
  return unwrap(tryCreateNavigationMenu(options))
}

export function tryCreateNavigationMenu<ID extends StableID>(
  options: NavigationMenuOptions<ID>,
): Result<FacadeConnection<NavigationMenuConnection<ID>>, MenuConstructionErrorCode> {
  return createFacadeConnection(options, (resolved) => createMenuControl({ ...resolved, kind: 'navigation-menu' }))
}
