import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createMenuControl, type PopupMenu, type PopupMenuOptions } from './overlay/menu-control.js'

export interface MenuButtonOptions<ID extends StableID = StableID> extends PopupMenuOptions<ID> {}
export interface MenuButtonConnection<ID extends StableID = StableID> extends PopupMenu<ID> {}

export function createMenuButton<ID extends StableID>(options: MenuButtonOptions<ID>): FacadeConnection<MenuButtonConnection<ID>> {
  return unwrap(tryCreateMenuButton(options))
}

export function tryCreateMenuButton<ID extends StableID>(options: MenuButtonOptions<ID>): Result<FacadeConnection<MenuButtonConnection<ID>>> {
  return createFacadeConnection(options, (connected: MenuButtonOptions<ID>): Result<MenuButtonConnection<ID>> => createMenuControl(connected, 'menu-button'))
}
