import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { createDrawerController, type DrawerControllerOptions, type DrawerEvent, type DrawerState } from '@sectile/core/drawer'
import { unwrap } from '@sectile/core/result'
import { connectValueControl, popupKeys, type TerminalUpdateOptions, type TerminalValueConnection } from './scalar/value-control.js'

export type { DrawerSide } from '@sectile/core/drawer'

export interface DrawerOptions extends DrawerControllerOptions, TerminalUpdateOptions {}

export type DrawerOpenChangeHandler = NonNullable<DrawerOptions['onOpenChange']>
export type DrawerInitialFocusHandler = NonNullable<DrawerOptions['onInitialFocus']>
export type DrawerFocusRestoreHandler = NonNullable<DrawerOptions['onFocusRestore']>
export type DrawerUpdateHandler = NonNullable<DrawerOptions['onUpdate']>
export type DrawerConnection = TerminalValueConnection<DrawerState, DrawerEvent, boolean>

export function createDrawer(options: DrawerOptions = {}): FacadeConnection<DrawerConnection> {
  return unwrap(tryCreateDrawer(options))
}

export function tryCreateDrawer(options: DrawerOptions = {}): Result<FacadeConnection<DrawerConnection>> {
  return createFacadeConnection(options, (options) => connectValueControl(createDrawerController(options, popupKeys), options))
}
