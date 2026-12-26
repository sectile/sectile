import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createMenuControl, type InlineMenu, type InlineMenuOptions } from './overlay/menu-control.js'

export interface MenuOptions<ID extends StableID = StableID> extends InlineMenuOptions<ID> {}
export interface MenuConnection<ID extends StableID = StableID> extends InlineMenu<ID> {}

export function createMenu<ID extends StableID>(options: MenuOptions<ID>): FacadeConnection<MenuConnection<ID>> {
  return unwrap(tryCreateMenu(options))
}

export function tryCreateMenu<ID extends StableID>(options: MenuOptions<ID>): Result<FacadeConnection<MenuConnection<ID>>> {
  return createFacadeConnection(options, (connected: MenuOptions<ID>): Result<MenuConnection<ID>> => createMenuControl(connected, 'menu'))
}
