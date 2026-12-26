import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createMenuControl, type InlineMenu, type InlineMenuOptions } from './overlay/menu-control.js'

export interface MenubarOptions<ID extends StableID = StableID> extends InlineMenuOptions<ID> {}
export interface MenubarConnection<ID extends StableID = StableID> extends InlineMenu<ID> {}

export function createMenubar<ID extends StableID>(options: MenubarOptions<ID>): FacadeConnection<MenubarConnection<ID>> {
  return unwrap(tryCreateMenubar(options))
}

export function tryCreateMenubar<ID extends StableID>(options: MenubarOptions<ID>): Result<FacadeConnection<MenubarConnection<ID>>> {
  return createFacadeConnection(options, (connected: MenubarOptions<ID>): Result<MenubarConnection<ID>> => createMenuControl(connected, 'menubar'))
}
