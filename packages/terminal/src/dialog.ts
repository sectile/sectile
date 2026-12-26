import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { createDialogController, type DialogControllerOptions, type DialogEvent, type DialogState } from '@sectile/core/dialog'
import { unwrap } from '@sectile/core/result'
import { connectValueControl, popupKeys, type TerminalUpdateOptions, type TerminalValueConnection } from './scalar/value-control.js'

export interface DialogOptions extends DialogControllerOptions, TerminalUpdateOptions {}

export type DialogOpenChangeHandler = NonNullable<DialogOptions['onOpenChange']>
export type DialogInitialFocusHandler = NonNullable<DialogOptions['onInitialFocus']>
export type DialogFocusRestoreHandler = NonNullable<DialogOptions['onFocusRestore']>
export type DialogUpdateHandler = NonNullable<DialogOptions['onUpdate']>
export type DialogConnection = TerminalValueConnection<DialogState, DialogEvent, boolean>

export function createDialog(options: DialogOptions = {}): FacadeConnection<DialogConnection> {
  return unwrap(tryCreateDialog(options))
}

export function tryCreateDialog(options: DialogOptions = {}): Result<FacadeConnection<DialogConnection>> {
  return createFacadeConnection(options, (options) => connectValueControl(createDialogController(options, popupKeys), options))
}
