import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createCheckboxController, type CheckboxControllerOptions, type CheckboxEvent, type CheckboxState, type CheckboxValue,
} from '@sectile/core/checkbox'
import { unwrap } from '@sectile/core/result'
import { connectValueControl, toggleKeys, type TerminalUpdateOptions, type TerminalValueConnection } from './scalar/value-control.js'

export interface CheckboxOptions extends CheckboxControllerOptions, TerminalUpdateOptions {}

export type CheckboxValueChangeHandler = NonNullable<CheckboxOptions['onValueChange']>
export type CheckboxUpdateHandler = NonNullable<CheckboxOptions['onUpdate']>
export type CheckboxConnection = TerminalValueConnection<CheckboxState, CheckboxEvent, CheckboxValue>

export function createCheckbox(options: CheckboxOptions = {}): FacadeConnection<CheckboxConnection> {
  return unwrap(tryCreateCheckbox(options))
}

export function tryCreateCheckbox(options: CheckboxOptions = {}): Result<FacadeConnection<CheckboxConnection>> {
  return createFacadeConnection(options, (options) => connectValueControl(createCheckboxController(options, toggleKeys), options))
}
