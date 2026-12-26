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

/** What `configure` takes: the items of a menu bar and the rules for them. */
export type MenubarConfiguration<ID extends StableID = StableID> = MenuControlConfiguration<ID>
export type MenubarOptions<ID extends StableID = StableID> = InlineMenuControlOptions<ID>
export type MenubarConnection<ID extends StableID = StableID> = MenuControl<ID>

export function createMenubar<ID extends StableID>(options: MenubarOptions<ID>): FacadeConnection<MenubarConnection<ID>> {
  return unwrap(tryCreateMenubar(options))
}

export function tryCreateMenubar<ID extends StableID>(
  options: MenubarOptions<ID>,
): Result<FacadeConnection<MenubarConnection<ID>>, MenuConstructionErrorCode> {
  return createFacadeConnection(options, (resolved) => createMenuControl({ ...resolved, kind: 'menubar' }))
}
