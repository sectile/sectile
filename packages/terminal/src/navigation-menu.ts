import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createMenuControl, type InlineMenu, type InlineMenuOptions } from './overlay/menu-control.js'

export interface NavigationMenuOptions<ID extends StableID = StableID> extends InlineMenuOptions<ID> {}
export interface NavigationMenuConnection<ID extends StableID = StableID> extends InlineMenu<ID> {}

export function createNavigationMenu<ID extends StableID>(options: NavigationMenuOptions<ID>): FacadeConnection<NavigationMenuConnection<ID>> {
  return unwrap(tryCreateNavigationMenu(options))
}

export function tryCreateNavigationMenu<ID extends StableID>(options: NavigationMenuOptions<ID>): Result<FacadeConnection<NavigationMenuConnection<ID>>> {
  return createFacadeConnection(
    options,
    (connected: NavigationMenuOptions<ID>): Result<NavigationMenuConnection<ID>> => createMenuControl(connected, 'navigation-menu'),
  )
}
