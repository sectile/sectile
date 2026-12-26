import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createAlertDialogController, type AlertDialogControllerOptions, type AlertDialogEvent, type AlertDialogState,
} from '@sectile/core/alert-dialog'
import { unwrap } from '@sectile/core/result'
import { connectValueControl, popupKeys, type TerminalUpdateOptions, type TerminalValueConnection } from './scalar/value-control.js'

export interface AlertDialogOptions extends AlertDialogControllerOptions, TerminalUpdateOptions {}

export type AlertDialogOpenChangeHandler = NonNullable<AlertDialogOptions['onOpenChange']>
export type AlertDialogInitialFocusHandler = NonNullable<AlertDialogOptions['onInitialFocus']>
export type AlertDialogFocusRestoreHandler = NonNullable<AlertDialogOptions['onFocusRestore']>
export type AlertDialogAnnounceHandler = NonNullable<AlertDialogOptions['onAnnounce']>
export type AlertDialogUpdateHandler = NonNullable<AlertDialogOptions['onUpdate']>
export type AlertDialogConnection = TerminalValueConnection<AlertDialogState, AlertDialogEvent, boolean>

export function createAlertDialog(options: AlertDialogOptions = {}): FacadeConnection<AlertDialogConnection> {
  return unwrap(tryCreateAlertDialog(options))
}

export function tryCreateAlertDialog(options: AlertDialogOptions = {}): Result<FacadeConnection<AlertDialogConnection>> {
  return createFacadeConnection(options, (options) =>
    connectValueControl(createAlertDialogController(options, popupKeys), options))
}
